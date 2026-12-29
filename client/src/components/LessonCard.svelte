<script lang="ts">
  import { fullName, initials, timeRange } from '../lib/format';
  import type { Lesson } from '../lib/types';

  let { lesson, onassign }: { lesson: Lesson; onassign: () => void } = $props();

  const start = $derived(new Date(lesson.startDate));
</script>

<article class="card">
  <div class="card-head">
    <div class="date">
      <strong>{String(start.getDate()).padStart(2, '0')}</strong>
      {start.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}
    </div>
    <div>
      <h3>{lesson.name}</h3>
      <p class="muted">{timeRange(lesson.startDate, lesson.endDate)}</p>
    </div>
  </div>
  <footer>
    <div class="avatars" title={lesson.students.map(fullName).join(', ')}>
      {#each lesson.students.slice(0, 4) as student (student.id)}
        <span class="avatar">{initials(student)}</span>
      {:else}
        <span class="muted">Sem alunos</span>
      {/each}
      {#if lesson.students.length > 4}<span class="avatar">+{lesson.students.length - 4}</span>{/if}
    </div>
    <button type="button" class="btn" onclick={onassign}>Matricular</button>
  </footer>
</article>
