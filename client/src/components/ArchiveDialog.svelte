<script lang="ts">
  import { setLessonArchived } from '../lib/api';
  import { plural } from '../lib/format';
  import type { DialogProps, Lesson } from '../lib/types';
  import Modal from './Modal.svelte';

  let { lesson, onclose, onsaved }: DialogProps & { lesson: Lesson } = $props();

  const count = $derived(lesson.students.length);

  async function archive() {
    await setLessonArchived(lesson.id, true);
    await onsaved('Aula arquivada. Ela continua em Aulas › Arquivadas.');
  }
</script>

<Modal title="Arquivar aula?" submitLabel="Arquivar" {onclose} onsubmit={archive}>
  <p class="muted break">
    “{lesson.name}” sairá da lista de aulas ativas e não aceitará novas matrículas.
    {count ? `${plural(count, 'matrícula')} ${count === 1 ? 'será mantida' : 'serão mantidas'}. ` : ''}Você pode restaurar quando quiser.
  </p>
</Modal>
