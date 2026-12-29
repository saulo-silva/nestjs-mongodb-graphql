<script lang="ts">
  import type { Snippet } from 'svelte';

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

  let error = $state('');
  let busy = $state(false);
  const headingId = $props.id();

  const open = (dialog: HTMLDialogElement) => dialog.showModal();

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    error = '';
    try {
      await onsubmit();
    } catch (failure) {
      error = (failure as Error).message;
    } finally {
      busy = false;
    }
  }
</script>

<dialog {@attach open} {onclose} aria-labelledby={headingId}>
  <form onsubmit={submit}>
    <h2 id={headingId}>{title}</h2>
    {@render children()}
    <p class="error" role="alert">{error}</p>
    <footer>
      <button type="button" class="btn" onclick={onclose}>Cancelar</button>
      <button class={['btn primary', { danger }]} disabled={busy || disabled}>{submitLabel}</button>
    </footer>
  </form>
</dialog>
