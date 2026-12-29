<script lang="ts">
  import { login } from '../lib/api';
  import Icon from './Icon.svelte';

  let { onlogin, notice = '' }: { onlogin: () => void; notice?: string } = $props();

  let username = $state('');
  let password = $state('');
  let error = $state('');
  let busy = $state(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    error = '';
    try {
      await login(username, password);
      onlogin();
    } catch (failure) {
      error = (failure as Error).message;
    } finally {
      busy = false;
    }
  }
</script>

<main class="login">
  <section class="hero">
    <div class="brand"><Icon name="cap" /> Escola</div>
    <div>
      <h2>Alunos e aulas organizados em um só lugar.</h2>
      <p>Cadastre, agende e matricule em poucos cliques.</p>
    </div>
    <small>Acesso restrito à administração</small>
  </section>
  <section class="login-side">
    <form id="login-form" onsubmit={submit}>
      <h1>Bem-vindo de volta</h1>
      <p class="muted">Entre para acessar o painel.</p>
      <label>Usuário <input bind:value={username} autocomplete="username" required maxlength="100" /></label>
      <label>Senha <input bind:value={password} type="password" autocomplete="current-password" required maxlength="200" /></label>
      <p class="error" role="alert">{error || notice}</p>
      <button class="btn primary" disabled={busy}>Entrar</button>
    </form>
  </section>
</main>
