<script lang="ts">
  import { graphql } from '../lib/api';
  import type { Deletion, DialogProps } from '../lib/types';
  import Modal from './Modal.svelte';

  let { title, message, mutation, id, done, onclose, onsaved }: Deletion & DialogProps = $props();

  async function remove() {
    // Lido antes do await: a prop deixa de existir se o diálogo for desmontado.
    const doneMessage = done;
    await graphql(`mutation ($id: ID!) { ${mutation}(id: $id) }`, { id });
    await onsaved(doneMessage);
  }
</script>

<Modal {title} submitLabel="Excluir" danger {onclose} onsubmit={remove}>
  <p class="muted break">{message}</p>
</Modal>
