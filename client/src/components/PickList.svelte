<script lang="ts" generics="T extends { id: string }">
  import type { Snippet } from 'svelte';
  import type { SvelteSet } from 'svelte/reactivity';
  import { matches, plural } from '../lib/format';
  import Icon from './Icon.svelte';

  interface Props {
    items: T[];
    selected: SvelteSet<string>;
    text: (item: T) => string;
    searchLabel: string;
    // No gênero do item: "selecionada" ou "selecionado".
    selectedWord: string;
    row: Snippet<[T]>;
    details?: (item: T) => string;
  }
  let { items, selected, text, searchLabel, selectedWord, row, details }: Props = $props();

  let search = $state('');
  const found = $derived(items.filter((item) => matches(text(item), search)));

  function toggle(id: string) {
    if (!selected.delete(id)) selected.add(id);
  }
</script>

<div class="wizard-tools">
  <input type="search" placeholder={searchLabel} aria-label={searchLabel} bind:value={search}
    onkeydown={(event) => event.key === 'Enter' && event.preventDefault()} />
  <span class="muted" aria-live="polite">{plural(selected.size, selectedWord)}</span>
  {#if found.some((item) => !selected.has(item.id))}
    <button type="button" class="link" onclick={() => found.forEach((item) => selected.add(item.id))}>Marcar {search.trim() ? 'encontrados' : 'todos'}</button>
  {/if}
  {#if selected.size}<button type="button" class="link" onclick={() => selected.clear()}>Limpar</button>{/if}
</div>
<div class="picks">
  {#each found as item (item.id)}
    <label class="pick">
      <input type="checkbox" checked={selected.has(item.id)} onchange={() => toggle(item.id)} />
      {@render row(item)}
      <span class="tick"><Icon name="check" /></span>
      {#if details}<small class="muted">{details(item)}</small>{/if}
    </label>
  {:else}
    <p class="empty">Nada encontrado para “{search}”.</p>
  {/each}
</div>
