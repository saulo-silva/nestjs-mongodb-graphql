<script lang="ts">
  import { untrack } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { graphql } from '../lib/api';
  import { addMonths, daysBetween, isTime, localDay, localTime, monthShort } from '../lib/calendar';
  import { fullName, initials, period, plural } from '../lib/format';
  import type { DialogProps, Lesson, Student } from '../lib/types';
  import Calendar, { presets } from './Calendar.svelte';
  import Icon from './Icon.svelte';
  import PickList from './PickList.svelte';
  import TimeField from './TimeField.svelte';
  import Wizard from './Wizard.svelte';

  interface Props extends DialogProps {
    lesson?: Lesson;
    students: Student[];
  }
  let { lesson, students, onclose, onsaved }: Props = $props();

  // Limite de matrículas por operação no servidor.
  const MAX_STUDENTS = 200;
  const steps = [
    { title: 'Aula', hint: 'Dê um nome' },
    { title: 'Período', hint: 'Duração e horário' },
    { title: 'Alunos', hint: 'Quem vai participar' },
    { title: 'Revisão', hint: 'Confira e confirme' },
  ];

  // Cópia inicial: o wizard é recriado a cada abertura.
  const original = untrack(() => {
    const from = lesson && new Date(lesson.startDate);
    const to = lesson && new Date(lesson.endDate);
    return {
      name: lesson?.name ?? '',
      startDay: from ? localDay(from) : '',
      endDay: to ? localDay(to) : '',
      startTime: from ? localTime(from) : '08:00',
      endTime: to ? localTime(to) : '09:00',
      studentIds: lesson?.students.map((s) => s.id) ?? [],
    };
  });

  let name = $state(original.name);
  let startDay = $state(original.startDay);
  let endDay = $state(original.endDay);
  let startTime = $state(original.startTime);
  let endTime = $state(original.endTime);
  const selected = new SvelteSet(original.studentIds);

  const start = $derived(new Date(`${startDay}T${startTime}`));
  const end = $derived(new Date(`${endDay}T${endTime}`));
  const scheduled = $derived(Boolean(startDay && endDay && isTime(startTime) && isTime(endTime)));
  const when = $derived(scheduled ? period(start.toISOString(), end.toISOString()) : '');
  const duration = $derived.by(() => {
    if (!startDay || !endDay) return '';
    const preset = presets.find((p) => addMonths(startDay, p.months) === endDay);
    return preset?.label ?? plural(daysBetween(startDay, endDay) + 1, 'dia');
  });
  const chosen = $derived(students.filter((s) => selected.has(s.id)));
  const added = $derived(chosen.filter((s) => !original.studentIds.includes(s.id)));
  const removed = $derived(students.filter((s) => original.studentIds.includes(s.id) && !selected.has(s.id)));
  const dirty = $derived(
    name !== original.name || startDay !== original.startDay || endDay !== original.endDay ||
      startTime !== original.startTime || endTime !== original.endTime || added.length > 0 || removed.length > 0,
  );

  function validate(step: number) {
    if (step === 0 && !name.trim()) return 'Dê um nome para a aula.';
    if (step === 1) {
      if (!startDay) return 'Escolha uma duração ou o dia de início.';
      if (!endDay) return 'Escolha o dia em que a aula termina.';
      if (!isTime(startTime) || !isTime(endTime)) return 'Informe os horários no formato 08:00.';
      if (end <= start) return 'O fim precisa ser depois do início.';
    }
    if (step === 2 && Math.max(added.length, removed.length) > MAX_STUDENTS) {
      return `Altere no máximo ${MAX_STUDENTS} alunos por vez.`;
    }
  }

  async function save() {
    // Lido antes do await: a prop deixa de existir se o wizard for desmontado.
    const message = lesson ? 'Aula atualizada.' : 'Aula criada.';
    const input = { name: name.trim(), startDate: start.toISOString(), endDate: end.toISOString() };
    const enroll = added.map((s) => s.id);
    if (lesson) {
      await graphql(`mutation ($input: UpdateLessonInput!) { updateLesson(updateLessonInput: $input) { id } }`, {
        input: { ...input, id: lesson.id, enroll, unenroll: removed.map((s) => s.id) },
      });
    } else {
      await graphql(`mutation ($input: CreateLessonInput!) { createLesson(createLessonInput: $input) { id } }`, {
        input: { ...input, students: enroll },
      });
    }
    await onsaved(message);
  }
</script>

{#snippet studentInfo(student: Student)}
  <span class="avatar">{initials(student)}</span>
  <span class="pick-info"><strong>{fullName(student)}</strong></span>
{/snippet}

<Wizard title={lesson ? 'Editar aula' : 'Nova aula'} saveLabel={lesson ? 'Salvar alterações' : 'Criar aula'}
  {steps} {dirty} {validate} {onclose} onsave={save}>
  {#snippet preview()}
    <div class="id-card-top"><span>Aula</span><span>{duration}</span></div>
    <div class="id-card-body">
      <span class="id-photo">
        {#if startDay}<span class="id-date">{startDay.slice(8)}<small>{monthShort(startDay)}</small></span>{:else}<Icon name="book" />{/if}
      </span>
      <strong class={{ placeholder: !name.trim() }}>{name.trim() || 'Nome da aula'}</strong>
    </div>
    <div class="id-card-foot">{when || 'Período a definir'}<br />{selected.size ? plural(selected.size, 'aluno') : 'Nenhum aluno ainda'}</div>
  {/snippet}

  {#snippet content(step, goTo, busy)}
    {#if step === 0}
      <h2>{lesson ? 'Como a aula se chama?' : 'O que vamos ensinar?'}</h2>
      <p class="muted lead">Use um nome fácil de reconhecer na agenda.</p>
      <div class="wizard-fields">
        <label>Nome da aula <input data-focus bind:value={name} required maxlength="100" autocomplete="off" placeholder="Ex.: Matemática" /></label>
      </div>
    {:else if step === 1}
      <h2 data-focus tabindex="-1">Quando acontece?</h2>
      <p class="muted lead">Escolha uma duração a partir {startDay ? 'do início marcado' : 'de hoje'} ou marque os dias no calendário.</p>
      <Calendar bind:start={startDay} bind:end={endDay} />
      <div class="times">
        <TimeField label="Horário de início" bind:value={startTime} />
        <TimeField label="Horário de término" bind:value={endTime} />
      </div>
    {:else if step === 2}
      <h2 data-focus tabindex="-1">Quem participa de {name.trim()}?</h2>
      <p class="muted lead">Marque quantos quiser. Também dá para matricular depois.</p>
      {#if students.length}
        <PickList items={students} {selected} text={fullName} searchLabel="Buscar aluno" selectedWord="selecionado" row={studentInfo} />
      {:else}
        <div class="wizard-empty">
          <span class="badge blue"><Icon name="users" /></span>
          <strong>Ainda não há alunos cadastrados</strong>
          <p class="muted">Crie a aula agora e matricule os alunos quando eles chegarem.</p>
        </div>
      {/if}
    {:else}
      <h2 data-focus tabindex="-1">Tudo certo com {name.trim()}?</h2>
      <p class="muted lead">Nada foi salvo ainda. Confira antes de confirmar.</p>
      <section class="review">
        <header><h3>Período · {duration}</h3><button type="button" class="link" disabled={busy} onclick={() => goTo(1)}>Alterar período</button></header>
        <p>{when}</p>
      </section>
      <section class="review">
        <header><h3>{plural(chosen.length, 'aluno')}</h3><button type="button" class="link" disabled={busy} onclick={() => goTo(2)}>Alterar alunos</button></header>
        {#each chosen as student (student.id)}
          <div class="review-row">
            {@render studentInfo(student)}
            {#if lesson && added.includes(student)}<span class="tag new">Entra</span>{/if}
          </div>
        {:else}
          <p class="muted">Nenhum aluno matriculado.</p>
        {/each}
      </section>
      {#if removed.length}
        <section class="review">
          <header><h3>Matrículas que serão removidas</h3></header>
          {#each removed as student (student.id)}
            <div class="review-row">{@render studentInfo(student)}<span class="tag gone">Sai</span></div>
          {/each}
        </section>
      {/if}
    {/if}
  {/snippet}
</Wizard>
