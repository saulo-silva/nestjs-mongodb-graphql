<script lang="ts">
  import type { Snippet } from 'svelte';
  import { DialogState } from '../lib/dialog.svelte';
  import '../wizard.css';
  import Icon from './Icon.svelte';

  interface Props {
    title: string;
    steps: { title: string; hint: string }[];
    saveLabel: string;
    // Há algo preenchido que se perderia ao fechar?
    dirty: boolean;
    // O que falta na etapa, ou undefined se ela está completa.
    validate: (step: number) => string | undefined;
    onsave: () => Promise<void>;
    onclose: () => void;
    preview: Snippet;
    content: Snippet<[step: number, goTo: (step: number) => void, busy: boolean]>;
  }
  let { title, steps, saveLabel, dirty, validate, onsave, onclose, preview, content }: Props = $props();

  let step = $state(0);
  // O aviso só aparece depois de tentar avançar, e some quando a etapa fica completa.
  let attempted = $state(false);
  let confirmingDiscard = $state(false);
  let dialog: HTMLDialogElement;

  const form = new DialogState(() => onclose());
  const error = $derived(form.error || (attempted && validate(step)) || '');

  // A cada etapa o foco vai para o conteúdo novo, e não fica no rodapé.
  $effect(() => {
    void step;
    dialog.querySelector<HTMLElement>('[data-focus]')?.focus();
  });

  function goTo(target: number) {
    if (form.busy) return;
    form.error = '';
    let next = step;
    while (next < target && !validate(next)) next++;
    attempted = next < target;
    step = attempted ? next : target;
  }

  function requestClose() {
    if (dirty) confirmingDiscard = true;
    else onclose();
  }

  function cancel(event: Event) {
    form.cancel(event);
    if (!form.busy && dirty) {
      event.preventDefault();
      confirmingDiscard = true;
    }
  }

  // Num segundo Escape seguido o navegador fecha sem respeitar o preventDefault acima.
  function closed(event: Event & { currentTarget: HTMLDialogElement }) {
    if (!form.busy && dirty) {
      event.currentTarget.showModal();
      confirmingDiscard = true;
    } else form.closed(event);
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (form.busy) return;
    if (step < steps.length - 1) goTo(step + 1);
    else form.run(onsave);
  }
</script>

<dialog class="wizard" bind:this={dialog} {@attach form.open} oncancel={cancel} onclose={closed} aria-label={title}>
  <aside class="wizard-rail">
    <div class="brand"><Icon name="cap" /> {title}</div>

    <ol class="wizard-steps">
      {#each steps as item, index (item.title)}
        <li class={{ done: index < step }}>
          <button type="button" aria-current={index === step ? 'step' : undefined} disabled={form.busy} onclick={() => goTo(index)}>
            <span class="marker">{#if index < step}<Icon name="check" />{:else}{index + 1}{/if}</span>
            <span class="step-text"><strong>{item.title}</strong><small>{item.hint}</small></span>
          </button>
        </li>
      {/each}
    </ol>

    <!-- Carteirinha: preenchida conforme a pessoa avança. -->
    <div class="id-card" aria-hidden="true">{@render preview()}</div>
  </aside>

  <form class="wizard-main" onsubmit={submit} oninput={() => (form.error = '')} novalidate>
    <header class="wizard-head">
      <span class="muted">Etapa {step + 1} de {steps.length}</span>
      <button type="button" class="btn icon-only" title="Fechar" aria-label="Fechar" disabled={form.busy} onclick={requestClose}><Icon name="close" /></button>
    </header>

    <div class="wizard-body">
      {#key step}
        <div class="wizard-step">{@render content(step, goTo, form.busy)}</div>
      {/key}
    </div>

    <footer class="wizard-foot">
      {#if confirmingDiscard}
        <p role="alert"><strong>Descartar o que você preencheu?</strong></p>
        <button type="button" class="btn" onclick={() => (confirmingDiscard = false)}>Continuar editando</button>
        <button type="button" class="btn primary danger" onclick={onclose}>Descartar</button>
      {:else}
        <p class="error" role="alert">{error}</p>
        {#if step > 0}
          <button type="button" class="btn" disabled={form.busy} onclick={() => goTo(step - 1)}><Icon name="left" /> Voltar</button>
        {/if}
        <!-- Um clique duplo em "Continuar" não pode avançar duas etapas nem salvar. -->
        <button class="btn primary" disabled={form.busy} onclick={(event) => event.detail > 1 && event.preventDefault()}>
          {#if step < steps.length - 1}
            Continuar <Icon name="right" />
          {:else}
            <Icon name="check" /> {form.busy ? 'Salvando…' : saveLabel}
          {/if}
        </button>
      {/if}
    </footer>
  </form>
</dialog>
