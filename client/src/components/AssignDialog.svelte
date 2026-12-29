<script lang="ts">
  import { graphql } from '../lib/api';
  import { fullName, initials } from '../lib/format';
  import type { DialogProps, Lesson, Student } from '../lib/types';
  import Modal from './Modal.svelte';

  interface Props extends DialogProps {
    lesson: Lesson;
    students: Student[];
  }
  let { lesson, students, onclose, onsaved }: Props = $props();

  let selected = $state<string[]>([]);
  const available = $derived(students.filter((s) => !lesson.students.some((x) => x.id === s.id)));

  async function assign() {
    if (!selected.length) throw new Error('Selecione ao menos um aluno.');
    await graphql(
      `mutation ($input: AssignStudentsToLessonInput!) { assignStudentsToLesson(assignStudentsToLessonInput: $input) { id } }`,
      { input: { lessonId: lesson.id, studentIds: selected } },
    );
    await onsaved('Alunos matriculados.');
  }
</script>

<Modal title="Matricular alunos" submitLabel="Matricular" disabled={!available.length} {onclose} onsubmit={assign}>
  <p class="muted">{lesson.name}</p>
  <div class="options">
    {#each available as student (student.id)}
      <label>
        <input type="checkbox" value={student.id} bind:group={selected} />
        <span class="avatar">{initials(student)}</span>
        {fullName(student)}
      </label>
    {:else}
      <p class="empty">{students.length ? 'Todos os alunos já estão matriculados.' : 'Cadastre um aluno primeiro.'}</p>
    {/each}
  </div>
</Modal>
