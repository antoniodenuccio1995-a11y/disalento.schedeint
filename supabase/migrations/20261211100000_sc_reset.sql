-- Recupero del codice dell'archivio.
-- Il codice è salvato solo come impronta, quindi non si può leggere. Chi gestisce il database crea un permesso monouso
-- (sc_reset: impronta sha256 del permesso, archivio, scadenza) e manda il link ?reset=<permesso>.
-- sc_nuovo_codice(permesso, codice) sposta schede e cartelle sul nuovo codice e cancella il permesso.

create table if not exists public.sc_reset (
  token_hash text primary key,
  archivio   text not null,
  scade      timestamptz not null
);
comment on table public.sc_reset is 'Permessi monouso per scegliere un nuovo codice dell''archivio. Si creano solo da amministratore.';
alter table public.sc_reset enable row level security;

create or replace function public.sc_nuovo_codice(p_token text, p_codice text)
returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_old text;
  v_new text := public.sc_impronta(p_codice);
  v_n integer;
begin
  if v_new is null then
    raise exception 'Il codice dell’archivio deve avere almeno 8 caratteri.' using errcode = '22023';
  end if;
  delete from public.sc_reset r
   where r.token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex') and r.scade > now()
  returning r.archivio into v_old;
  if v_old is null then
    raise exception 'Questo link di recupero non vale più: chiedine uno nuovo.' using errcode = '42501';
  end if;
  delete from public.sc_reset r where r.scade <= now();
  update public.sc_schede s set archivio = v_new where s.archivio = v_old;
  get diagnostics v_n = row_count;
  insert into public.sc_cartelle (archivio, nome, creata)
    select v_new, c.nome, c.creata from public.sc_cartelle c where c.archivio = v_old on conflict do nothing;
  delete from public.sc_cartelle c where c.archivio = v_old and v_old <> v_new;
  return v_n;
end;
$$;

revoke all on function public.sc_nuovo_codice(text, text) from public;
grant execute on function public.sc_nuovo_codice(text, text) to anon, authenticated;
