<script lang="ts">
  import { graphql } from '../lib/api';
  import type { DialogProps } from '../lib/types';
  import Modal from './Modal.svelte';

  let { onclose, onsaved }: DialogProps = $props();

  let name = $state('');
  let start = $state('');
  let end = $state('');

  async function save() {
    const startDate = new Date(start);
    const endDate = new Date(end);
    if (endDate <= startDate) throw new Error('O fim precisa ser depois do início.');
    await graphql(`mutation ($input: CreateLessonInput!) { createLesson(createLessonInput: $input) { id } }`, {
      input: { name, startDate: startDate.toISOString(), endDate: endDate.toISOString() },
    });
    await onsaved('Aula criada.');
  }
</script>

<Modal title="Nova aula" submitLabel="Criar aula" {onclose} onsubmit={save}>
  <label>Nome da aula <input bind:value={name} required maxlength="100" autocomplete="off" /></label>
  <div class="row">
    <label>Início <input bind:value={start} type="datetime-local" required /></label>
    <label>Fim <input bind:value={end} type="datetime-local" required /></label>
  </div>
</Modal>
