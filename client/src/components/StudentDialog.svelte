<script lang="ts">
  import { untrack } from 'svelte';
  import { graphql } from '../lib/api';
  import type { DialogProps, Student } from '../lib/types';
  import Modal from './Modal.svelte';

  interface Props extends DialogProps {
    student?: Student;
  }
  let { student, onclose, onsaved }: Props = $props();

  // Cópia inicial: o formulário é recriado a cada abertura.
  let firstName = $state(untrack(() => student?.firstName ?? ''));
  let lastName = $state(untrack(() => student?.lastName ?? ''));

  async function save() {
    // Lido antes do await: a prop deixa de existir se o diálogo for desmontado.
    const message = student ? 'Aluno atualizado.' : 'Aluno cadastrado.';
    if (student) {
      await graphql(`mutation ($input: UpdateStudentInput!) { updateStudent(updateStudentInput: $input) { id } }`, {
        input: { id: student.id, firstName, lastName },
      });
    } else {
      await graphql(`mutation ($input: CreateStudentInput!) { createStudent(createStudentInput: $input) { id } }`, {
        input: { firstName, lastName },
      });
    }
    await onsaved(message);
  }
</script>

<Modal title={student ? 'Editar aluno' : 'Novo aluno'} submitLabel={student ? 'Salvar' : 'Cadastrar'} {onclose} onsubmit={save}>
  <label>Nome <input bind:value={firstName} required maxlength="100" autocomplete="off" /></label>
  <label>Sobrenome <input bind:value={lastName} required maxlength="100" autocomplete="off" /></label>
</Modal>
