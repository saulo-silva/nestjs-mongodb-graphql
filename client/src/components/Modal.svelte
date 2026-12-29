<script lang="ts">
  import type { Snippet } from 'svelte';
  import { DialogState } from '../lib/dialog.svelte';

  interface Props {
    title: string;
    submitLabel: string;
    danger?: boolean;
    disabled?: boolean;
    onclose: () => void;
    onsubmit: () => Promise<void>;
    children: Snippet;
  }
  let { title, submitLabel, danger = false, disabled = false, onclose, onsubmit, children }: Props = $props();

  const state = new DialogState(() => onclose());
  const headingId = $props.id();

  function submit(event: SubmitEvent) {
    event.preventDefault();
    state.run(onsubmit);
  }
</script>

<dialog {@attach state.open} oncancel={state.cancel} onclose={state.closed} aria-labelledby={headingId}>
  <form onsubmit={submit}>
    <h2 id={headingId}>{title}</h2>
    {@render children()}
    <p class="error" role="alert">{state.error}</p>
    <footer>
      <button type="button" class="btn" disabled={state.busy} onclick={onclose}>Cancelar</button>
      <button class={['btn primary', { danger }]} disabled={state.busy || disabled}>{submitLabel}</button>
    </footer>
  </form>
</dialog>
