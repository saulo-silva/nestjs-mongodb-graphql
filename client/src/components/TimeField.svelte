<script lang="ts">
  import { isTime, normalizeTime } from '../lib/calendar';

  let { label, value = $bindable() }: { label: string; value: string } = $props();

  // Setas para cima e para baixo andam de 15 em 15 minutos.
  function step(event: KeyboardEvent) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const current = normalizeTime(value);
    if (!isTime(current)) return;
    const [hours, minutes] = current.split(':').map(Number);
    const total = (hours * 60 + minutes + (event.key === 'ArrowUp' ? 15 : -15) + 1440) % 1440;
    value = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
</script>

<label>{label}
  <input bind:value inputmode="numeric" maxlength="5" autocomplete="off" placeholder="08:00"
    onkeydown={step} onchange={() => (value = normalizeTime(value))} />
</label>
