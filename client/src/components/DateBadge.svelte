<script lang="ts">
  let { value }: { value: string } = $props();

  const date = $derived(new Date(value));
</script>

<span class="date">
  <strong>{String(date.getDate()).padStart(2, '0')}</strong>
  {date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}
</span>
