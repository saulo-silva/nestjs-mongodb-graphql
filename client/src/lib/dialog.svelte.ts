// Estado comum aos diálogos: erro, envio em andamento e regras de fechamento.
export class DialogState {
  error = $state('');
  busy = $state(false);

  constructor(private onclose: () => void) {}

  open = (dialog: HTMLDialogElement) => dialog.showModal();

  // Durante o envio o diálogo não fecha: a operação não pode mais ser cancelada.
  cancel = (event: Event) => {
    if (this.busy) event.preventDefault();
  };

  // O navegador pode ignorar o preventDefault acima num segundo Escape seguido.
  closed = (event: Event & { currentTarget: HTMLDialogElement }) => {
    if (this.busy) event.currentTarget.showModal();
    else this.onclose();
  };

  run = async (action: () => Promise<void>) => {
    this.busy = true;
    this.error = '';
    try {
      await action();
    } catch (failure) {
      this.error = (failure as Error).message;
    } finally {
      this.busy = false;
    }
  };
}
