<script lang="ts">
  import { graphql } from '../lib/api';
  import { fullName, plural } from '../lib/format';
  import type { DialogProps, Student } from '../lib/types';
  import Modal from './Modal.svelte';

  interface Props extends DialogProps {
    student: Student;
    lessonCount: number;
  }
  let { student, lessonCount, onclose, onsaved }: Props = $props();

  async function remove() {
    await graphql(`mutation ($id: ID!) { deleteStudent(id: $id) }`, { id: student.id });
    await onsaved('Aluno excluído.');
  }
</script>

<Modal title="Excluir aluno?" submitLabel="Excluir" danger {onclose} onsubmit={remove}>
  <p class="muted">
    {fullName(student)} será excluído{lessonCount ? ` e a matrícula em ${plural(lessonCount, 'aula')} será removida` : ''}.
    Não dá para desfazer.
  </p>
</Modal>
