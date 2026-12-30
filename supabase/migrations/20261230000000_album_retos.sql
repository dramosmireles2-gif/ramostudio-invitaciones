-- Álbum con retos por mesa (paquete Premium, evento.album en evento.json).
--
-- - Un evento tiene álbum solo si le ponemos `album_clave` (la damos de alta
--   nosotros al vender la Premium, ver supabase/README.md). La clave va en el
--   QR de cada mesa (/album/?e=<slug>&m=<mesa>&k=<clave>): sin ella no se ven
--   ni se suben fotos. No se deriva de nada y es de 10 caracteres sin ambiguos.
-- - Las fotos van en el bucket `album`, en <evento_id>/<clave>/<foto>.jpg (y
--   <foto>-mini.jpg, la miniatura de la galería). El bucket es de enlaces
--   públicos pero nadie puede listarlo: una foto solo se abre con su enlace,
--   que lleva la clave del álbum y el id de la foto, y la lista de fotos solo
--   la da album_publico con la clave (o la tabla, a la pareja). Así las fotos
--   cargan rápido y se guardan en caché, sin enlaces firmados que venzan.
-- - Los datos de cada foto (mesa, reto, quién la subió, si está oculta) van en
--   `fotos_album`, como las demás tablas (columna `datos`). Los invitados solo
--   escriben con invitado_foto_album; la pareja lee y oculta las suyas.

alter table public.eventos add column album_clave text
  check (album_clave is null or album_clave ~ '^[A-HJ-KM-NP-Z2-9]{10}$');

create table public.fotos_album (
  id text primary key,
  evento_id text not null references public.eventos (id) on delete cascade,
  datos jsonb not null,
  actualizado timestamptz not null default now()
);
create index on public.fotos_album (evento_id);

alter table public.fotos_album enable row level security;
create policy "la pareja administra las fotos de su álbum" on public.fotos_album
  for all to authenticated using (public.es_admin(evento_id)) with check (public.es_admin(evento_id));

-- Máximo de fotos por evento (para que nadie llene el espacio): 3000 fotos de
-- unos 300 KB + miniatura son ~1 GB, el espacio del plan gratis de Supabase.
create function public.album_lleno(p_evento text) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.fotos_album where evento_id = p_evento) >= 3000
    or (select count(*) from storage.objects where bucket_id = 'album' and name like p_evento || '/%') >= 6100;
$$;

-- ¿La ruta <evento>/<clave>/<archivo> es de un álbum abierto con esa clave?
create function public.album_ruta_valida(p_ruta text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.eventos e
    where e.album_clave is not null
      and split_part(p_ruta, '/', 1) = e.id
      and split_part(p_ruta, '/', 2) = e.album_clave
      and split_part(p_ruta, '/', 3) ~ '^alb_[a-z0-9]{6,24}(-mini)?\.jpg$'
      and split_part(p_ruta, '/', 4) = ''
  );
$$;

-- Solo JPEG (el celular ya las reduce) de hasta 2 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('album', 'album', true, 2097152, array['image/jpeg']);

-- Con la clave se sube (sin reemplazar). No hay regla para que un invitado
-- lea storage.objects: así nadie puede listar el bucket ni ver las claves.
create policy "con la clave se suben fotos al album" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'album' and public.album_ruta_valida(name) and not public.album_lleno(split_part(name, '/', 1)));
-- La pareja ve y borra las fotos de su evento.
create policy "la pareja ve las fotos de su album" on storage.objects
  for select to authenticated
  using (bucket_id = 'album' and public.es_admin(split_part(name, '/', 1)));
create policy "la pareja borra las fotos de su album" on storage.objects
  for delete to authenticated
  using (bucket_id = 'album' and public.es_admin(split_part(name, '/', 1)));

-- Para el invitado con la clave: las mesas (id y nombre) y las fotos visibles.
-- Con una clave que no es, null.
create function public.album_publico(p_slug text, p_clave text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'mesas', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'nombre', m.datos ->> 'nombre'))
      from public.mesas m where m.evento_id = e.id), '[]'::jsonb),
    'fotos', coalesce((select jsonb_agg(f.datos) from public.fotos_album f
      where f.evento_id = e.id and coalesce((f.datos ->> 'oculta')::boolean, false) = false), '[]'::jsonb)
  )
  from public.eventos e
  where e.slug = p_slug and e.album_clave is not null and e.album_clave = upper(trim(coalesce(p_clave, '')));
$$;

-- Un invitado registra la foto que ya subió al bucket.
create function public.invitado_foto_album(p_slug text, p_clave text, p_foto jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_evento text;
  v_clave text;
begin
  select id, album_clave into v_evento, v_clave from public.eventos
  where slug = p_slug and album_clave is not null and album_clave = upper(trim(coalesce(p_clave, '')));
  if v_evento is null then raise exception 'album_invalido'; end if;
  if p_foto ->> 'eventoId' is distinct from v_evento
    or coalesce(p_foto ->> 'id', '') !~ '^alb_[a-z0-9]{6,24}$'
    or p_foto ->> 'ruta' is distinct from v_evento || '/' || v_clave || '/' || (p_foto ->> 'id') || '.jpg'
    or not exists (select 1 from public.mesas where evento_id = v_evento and id = p_foto ->> 'mesaId')
    or coalesce(p_foto ->> 'retoId', '') !~ '^[a-z0-9-]{0,40}$'
    or length(coalesce(p_foto ->> 'autor', '')) > 40
    or coalesce((p_foto ->> 'oculta')::boolean, false)
    or (p_foto - 'id' - 'eventoId' - 'mesaId' - 'retoId' - 'autor' - 'fecha' - 'ruta' - 'oculta') <> '{}'::jsonb
    or public.album_lleno(v_evento) then
    raise exception 'foto_invalida';
  end if;
  -- La fecha la pone el servidor (para el orden de los retos y los puntos).
  insert into public.fotos_album (id, evento_id, datos)
  values (p_foto ->> 'id', v_evento, p_foto || jsonb_build_object('fecha', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')))
  on conflict (id) do nothing;
end;
$$;

grant execute on function public.album_ruta_valida(text) to anon, authenticated;
grant execute on function public.album_lleno(text) to anon, authenticated;
grant execute on function public.album_publico(text, text) to anon, authenticated;
grant execute on function public.invitado_foto_album(text, text, jsonb) to anon, authenticated;
