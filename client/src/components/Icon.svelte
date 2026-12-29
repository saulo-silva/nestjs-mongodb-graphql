<script lang="ts" module>
  const paths = {
    cap: 'M22 10 12 5 2 10l10 5 10-5ZM6 12v5c0 1 3 3 6 3s6-2 6-3v-5M22 10v6',
    home: 'M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
    users: 'M5 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 8M18 15c2.5.6 4 2.6 4 6',
    book: 'M4 19V5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h14',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
    plus: 'M12 5v14M5 12h14',
    out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
    archive: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
    restore: 'M3 4h18v5H3zM5 9v11h14V9M12 18v-6M9 14.5l3-3 3 3',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    close: 'M6 6l12 12M18 6 6 18',
    left: 'M19 12H5M11 6l-6 6 6 6',
    right: 'M5 12h14M13 6l6 6-6 6',
    down: 'M6 9l6 6 6-6',
    prev: 'M15 6l-6 6 6 6',
    next: 'M9 6l6 6-6 6',
    first: 'M12 6l-6 6 6 6M19 6l-6 6 6 6',
    last: 'M5 6l6 6-6 6M12 6l6 6-6 6',
  };
  export type IconName = keyof typeof paths;
</script>

<script lang="ts">
  let { name }: { name: IconName } = $props();
</script>

<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>
