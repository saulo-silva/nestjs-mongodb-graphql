<script lang="ts">
  import { fullName, initials, period } from '../lib/format';
  import type { Lesson } from '../lib/types';
  import DateBadge from './DateBadge.svelte';
  import Icon, { type IconName } from './Icon.svelte';

  interface Props {
    lesson: Lesson;
    onassign: () => void;
    onedit: () => void;
    onarchive: () => void;
    onrestore: () => void;
    ondelete: () => void;
  }
  let { lesson, onassign, onedit, onarchive, onrestore, ondelete }: Props = $props();
</script>

{#snippet action(label: string, icon: IconName, onclick: () => void, danger = false)}
  <button type="button" class={['btn icon-only', { delete: danger }]} title={label} aria-label="{label} {lesson.name}" {onclick}>
    <Icon name={icon} />
  </button>
{/snippet}

<article class={['card', { archived: lesson.archived }]}>
  <div class="card-head">
    <DateBadge value={lesson.startDate} />
    <div>
      <h3>{lesson.name}</h3>
      <p class="muted">{period(lesson.startDate, lesson.endDate)}</p>
    </div>
  </div>
  <div class="avatars" title={lesson.students.map(fullName).join(', ')}>
    {#each lesson.students.slice(0, 5) as student (student.id)}
      <span class="avatar">{initials(student)}</span>
    {:else}
      <span class="muted">Sem alunos</span>
    {/each}
    {#if lesson.students.length > 5}<span class="avatar">+{lesson.students.length - 5}</span>{/if}
  </div>
  <footer>
    {#if lesson.archived}
      <button type="button" class="btn grow" onclick={onrestore}><Icon name="restore" /> Restaurar</button>
    {:else}
      <button type="button" class="btn grow" onclick={onassign}>Matricular</button>
      {@render action('Editar', 'edit', onedit)}
      {@render action('Arquivar', 'archive', onarchive)}
    {/if}
    {@render action('Excluir', 'trash', ondelete, true)}
  </footer>
</article>
