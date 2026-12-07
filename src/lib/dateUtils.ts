import type { ServiceOrder } from '../types';

export function maskTimeValue(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}:${digits.slice(2)}`;
  }
  return digits;
}

export function isValidTime(hhmm: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(hhmm)) return false;
  const [h, m] = hhmm.split(':').map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

export function toBrDateTime(isoDate: string, hhmm: string): string {
  if (!isoDate || !hhmm) return '';
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return '';
  return `${d}/${m}/${y} ${hhmm}`;
}

export function parseToDateAndTime(str: string): { date: string; time: string } {
  if (!str) return { date: '', time: '' };
  const br = String(str).match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}:\d{2})/);
  if (br) return { date: `${br[3]}-${br[2]}-${br[1]}`, time: br[4] };
  const iso = String(str).match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2})/);
  if (iso) return { date: `${iso[1]}-${iso[2]}-${iso[3]}`, time: iso[4] };
  return { date: '', time: '' };
}

export function formatPtBrDateTime(val: string | undefined | null, withSeconds: boolean): string {
  if (!val) return '';
  let s = String(val).trim();
  if (/^\d{2}\/\d{2}\/\d{4}/.test(s)) {
    return s.replace(/\s*GMT.*$/i, '').trim();
  }
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?/);
  if (iso) {
    const sec = withSeconds && iso[5] ? `:${iso[5]}` : '';
    return `${iso[3]}/${iso[2]}/${iso[1]} ${iso[4]}${sec}`;
  }
  if (s.includes('GMT') || s.includes('Hora') || s.includes('Standard Time')) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      const pad = (n: number) => String(n).padStart(2, '0');
      const base = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
      return withSeconds ? `${base}:${pad(d.getSeconds())}` : base;
    }
    s = s.replace(/\s*GMT.*$/i, '').trim();
  }
  return s;
}

export function parseBrOrIsoToDateObj(str: string): Date | null {
  if (!str) return null;
  const s = String(str).trim();
  const br = s.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (br) {
    return new Date(
      Number(br[3]),
      Number(br[2]) - 1,
      Number(br[1]),
      Number(br[4]),
      Number(br[5]),
      Number(br[6] || 0),
    );
  }
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (iso) {
    return new Date(
      Number(iso[1]),
      Number(iso[2]) - 1,
      Number(iso[3]),
      Number(iso[4]),
      Number(iso[5]),
      Number(iso[6] || 0),
    );
  }
  return null;
}

export function isOrderExecuting(o: ServiceOrder): boolean {
  return String(o.status || '').trim() === 'Executando Serviço';
}

export function isOrderLate(o: ServiceOrder): boolean {
  if (o.status === 'Executado' || isOrderExecuting(o)) return false;
  const execDate = parseBrOrIsoToDateObj(o.dataExecucao);
  if (!execDate) return false;
  return execDate.getTime() < Date.now();
}

export function formatBlocoLabel(bloco: string): string {
  if (!bloco) return '';
  const clean = bloco.trim();
  if (clean.toUpperCase() === 'GUARAPARI') return 'Guarapari';
  if (clean.toUpperCase() === 'PARATI') return 'Parati';
  if (clean.toUpperCase() === 'CAMBORIU') return 'Camboriú';
  if (clean.toUpperCase() === 'ARARUAMA') return 'Araruama';
  if (clean.toUpperCase() === 'CENTRAL') return 'Central';
  return clean;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function exportOrdersToCsv(orders: ServiceOrder[]): void {
  const headers = [
    'Nº OS',
    'Abertura',
    'Bloco',
    'Apartamento',
    'Solicitante',
    'Prev. Execução',
    'Tipo de Serviço',
    'Descrição',
    'Responsável',
    'Porteiro',
    'Status',
    'Conclusão',
  ];

  const escapeCell = (val: string) => {
    const safe = String(val ?? '').replace(/"/g, '""');
    return `"${safe}"`;
  };

  const rows = orders.map((o) => {
    const statusLabel =
      o.status === 'Executado'
        ? 'Executado'
        : isOrderExecuting(o)
          ? 'Executando Serviço'
          : isOrderLate(o)
            ? 'Atrasado'
            : 'Em Aberto';
    return [
      o.numeroOS,
      formatPtBrDateTime(o.dataAbertura, true),
      o.bloco,
      o.apartamento,
      o.solicitante,
      formatPtBrDateTime(o.dataExecucao, false),
      o.tipoServico,
      o.descricao,
      o.nomeResponsavel,
      o.nomePorteiro,
      statusLabel,
      o.status === 'Executado' ? formatPtBrDateTime(o.dataConclusao, true) : '',
    ]
      .map(escapeCell)
      .join(';');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCell).join(';'), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = getTodayIsoDate();
  link.href = url;
  link.setAttribute('download', `ordens-servico-${stamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
