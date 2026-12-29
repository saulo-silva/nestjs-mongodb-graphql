<script lang="ts" module>
  // Durações usuais dos projetos, em meses.
  export const presets = [
    { months: 3, label: '3 meses' },
    { months: 6, label: '6 meses' },
    { months: 12, label: '1 ano' },
  ];
</script>

<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import {
    addDays, addMonths, daysOfMonth, localDay, longDay, monthName, monthOf, monthShort, shortDay, weekday, type Day,
  } from '../lib/calendar';
  import '../calendar.css';
  import Icon, { type IconName } from './Icon.svelte';

  // Vazios enquanto a pessoa não escolheu.
  let { start = $bindable(), end = $bindable() }: { start: Day | ''; end: Day | '' } = $props();

  const today = localDay();
  const weekdays = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const wide = new MediaQuery('min-width: 1160px');

  // Qual data o próximo clique define.
  let field = $state<'start' | 'end'>(untrack(() => (start && !end ? 'end' : 'start')));
  let view = $state(untrack(() => monthOf(start || today)));
  let yearView = $state(false);
  let hovered = $state<Day | ''>('');
  let cursor = $state<Day>(untrack(() => start || today));
  let root: HTMLElement;

  const months = $derived(wide.current ? [view, addMonths(view, 1)] : [view]);
  const year = $derived(Number(view.slice(0, 4)));
  const yearMonths = $derived(Array.from({ length: 12 }, (_, index) => addMonths(`${view.slice(0, 4)}-01-01`, index)));
  const preset = $derived(start && end ? presets.find((p) => addMonths(start, p.months) === end) : undefined);
  // Antes de escolher o fim, a faixa acompanha o mouse.
  const rangeEnd = $derived(end || (field === 'end' && hovered > start ? hovered : start));
  // Só um dia recebe Tab; as setas andam entre os outros.
  const tabStop = $derived(months.includes(monthOf(cursor)) ? cursor : view);
  const title = $derived.by(() => {
    const last = months[months.length - 1];
    if (last === view) return `${monthName(view)} ${year}`;
    const lastYear = last.slice(0, 4);
    return `${monthName(view)}${lastYear === String(year) ? '' : ` ${year}`} – ${monthName(last)} ${lastYear}`;
  });

  function pick(day: Day) {
    cursor = day;
    hovered = '';
    if (field === 'end' && start && day >= start) {
      end = day;
      field = 'start';
      return;
    }
    // Com 3 meses, 6 meses ou 1 ano marcado, o fim acompanha o novo início.
    const months = field === 'start' ? preset?.months : undefined;
    start = day;
    if (months) {
      end = addMonths(day, months);
    } else {
      if (field === 'end' || end < day) end = '';
      field = 'end';
    }
  }

  function applyPreset(months: number) {
    const from = start || today;
    start = from;
    end = addMonths(from, months);
    field = 'start';
    show(from);
  }

  function show(day: Day) {
    yearView = false;
    cursor = day;
    view = monthOf(day);
  }

  function edit(next: 'start' | 'end') {
    field = next;
    show((next === 'start' ? start : end) || start || today);
  }

  function openMonth(month: Day) {
    view = month;
    yearView = false;
  }

  async function moveCursor(event: KeyboardEvent, day: Day) {
    const moves: Record<string, () => Day> = {
      ArrowLeft: () => addDays(day, -1),
      ArrowRight: () => addDays(day, 1),
      ArrowUp: () => addDays(day, -7),
      ArrowDown: () => addDays(day, 7),
      Home: () => addDays(day, -weekday(day)),
      End: () => addDays(day, 6 - weekday(day)),
      PageUp: () => addMonths(day, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(day, event.shiftKey ? 12 : 1),
    };
    if (!moves[event.key]) return;
    event.preventDefault();
    cursor = moves[event.key]();
    if (cursor < view) view = monthOf(cursor);
    else if (!months.includes(monthOf(cursor))) view = addMonths(monthOf(cursor), 1 - months.length);
    await tick();
    root.querySelector<HTMLElement>(`[data-day="${cursor}"]`)?.focus();
  }

  // Escape fecha só a visão do ano, e não o wizard inteiro.
  function closeYear(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !yearView) return;
    event.preventDefault();
    yearView = false;
  }
</script>

{#snippet nav(label: string, icon: IconName, amount: number)}
  <button type="button" class="cal-nav" title={label} aria-label={label} onclick={() => (view = addMonths(view, amount))}>
    <Icon name={icon} />
  </button>
{/snippet}

{#snippet dateField(name: 'start' | 'end', label: string, value: Day | '')}
  <button type="button" class="date-field" aria-pressed={field === name} onclick={() => edit(name)}>
    <small>{label}</small>
    <strong class={{ placeholder: !value }}>{value ? shortDay(value) : 'Escolha o dia'}</strong>
  </button>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="calendar" bind:this={root} onkeydown={closeYear}>
  <div class="presets" role="group" aria-label="Duração">
    {#each presets as { months, label } (months)}
      <button type="button" class="preset" aria-pressed={preset?.months === months} onclick={() => applyPreset(months)}>
        <strong>{label}</strong>
        <small>até {shortDay(addMonths(start || today, months))}</small>
      </button>
    {/each}
  </div>

  <div class="cal-panel">
    <div class="date-fields">
      {@render dateField('start', 'Início', start)}
      <Icon name="right" />
      {@render dateField('end', 'Fim', end)}
    </div>

    <div class="cal-bar">
      <div>
        {@render nav('Ano anterior', 'first', -12)}
        {#if !yearView}{@render nav('Mês anterior', 'prev', -1)}{/if}
      </div>
      <button type="button" class="cal-title" aria-expanded={yearView} title="Ver o ano inteiro" onclick={() => (yearView = !yearView)}>
        <span aria-live="polite">{yearView ? year : title}</span> <Icon name="down" />
      </button>
      <div>
        <button type="button" class="cal-today" onclick={() => show(today)}>Hoje</button>
        {#if !yearView}{@render nav('Próximo mês', 'next', 1)}{/if}
        {@render nav('Próximo ano', 'last', 12)}
      </div>
    </div>

    {#if yearView}
      <div class="cal-year">
        {#each yearMonths as month (month)}
          <button type="button" aria-label="{monthName(month)} de {year}"
            class={{ inside: start && month >= monthOf(start) && month <= monthOf(rangeEnd), now: month === monthOf(today) }}
            onclick={() => openMonth(month)}>{monthShort(month)}</button>
        {/each}
      </div>
    {:else}
      <div class="cal-months" role="group" aria-label="Dias" onpointerleave={() => (hovered = '')}>
        {#each months as month (month)}
          <div class="cal-month">
            {#if months.length > 1}<p class="cal-caption">{monthName(month)}</p>{/if}
            <div class="cal-grid">
              {#each weekdays as name (name)}<span class="cal-weekday" aria-hidden="true">{name}</span>{/each}
              {#each { length: weekday(month) } as _, index (index)}<span></span>{/each}
              {#each daysOfMonth(month) as day (day)}
                <button type="button" data-day={day} aria-label={longDay(day)} aria-current={day === today ? 'date' : undefined}
                  aria-pressed={day === start || day === end} tabindex={day === tabStop ? 0 : -1}
                  class={['day', {
                    inside: start && day >= start && day <= rangeEnd && rangeEnd !== start,
                    edge: day === start || (day === rangeEnd && Boolean(start)),
                    from: day === start,
                    to: day === rangeEnd,
                  }]}
                  onclick={() => pick(day)} onpointerenter={() => (hovered = day)} onkeydown={(event) => moveCursor(event, day)}>
                  <span>{Number(day.slice(8))}</span>
                </button>
              {/each}
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>
