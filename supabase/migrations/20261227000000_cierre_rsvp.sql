-- Cierre de confirmaciones por evento (evento.rsvp.cerrarEnLimite en la
-- invitación). rsvp_cierre es el momento en que termina el día límite, en la
-- zona del evento (p. ej. 2027-01-24 00:00 de la CDMX = 2027-01-24 06:00 UTC).
-- Vacío = nunca se cierra: los eventos que no lo usan siguen igual. Si la
-- pareja cambia la fecha límite en el panel, hay que actualizar esta columna.
alter table public.eventos add column rsvp_cierre timestamptz;

create or replace function public.invitado_guardar(
  p_slug text, p_codigo text, p_familia jsonb, p_actividad jsonb, p_mensajes jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_evento text;
  v_codigo text := upper(trim(coalesce(p_codigo, '')));
  v_actual jsonb;
  v_familia text;
  v_pases int;
  v_conf int;
  v_cierre timestamptz;
  x jsonb;
begin
  select id, rsvp_cierre into v_evento, v_cierre from public.eventos where slug = p_slug;
  if v_evento is null then raise exception 'evento_no_encontrado'; end if;

  if p_familia is not null then
    if p_familia ->> 'codigo' is distinct from v_codigo or p_familia ->> 'eventoId' is distinct from v_evento then
      raise exception 'familia_invalida';
    end if;
    v_pases := (p_familia ->> 'pasesAsignados')::int;
    v_conf := (p_familia -> 'rsvp' ->> 'pasesConfirmados')::int;
    if coalesce(p_familia -> 'rsvp' ->> 'estado', '') not in ('pendiente', 'confirmado', 'no_asiste')
      or v_conf is null or v_conf < 0 or v_conf > v_pases
      or jsonb_typeof(p_familia -> 'personas') <> 'array' then
      raise exception 'respuesta_invalida';
    end if;

    select datos into v_actual from public.familias where evento_id = v_evento and codigo = v_codigo;
    -- Pasado el cierre ya no se confirma ni se cambia la respuesta (sí se
    -- registra cuándo abrió la invitación).
    if v_cierre is not null and now() >= v_cierre
      and (v_actual is null or (p_familia -> 'rsvp') is distinct from (v_actual -> 'rsvp')) then
      raise exception 'rsvp_cerrado';
    end if;
    if v_actual is not null then
      -- Solo cambian su respuesta, cuándo abrió y, si alguien no va, que deje libre su lugar.
      if (p_familia - 'rsvp' - 'abrioFecha' - 'personas') <> (v_actual - 'rsvp' - 'abrioFecha' - 'personas')
        or jsonb_array_length(p_familia -> 'personas') <> jsonb_array_length(v_actual -> 'personas')
        or exists (
          select 1
          from jsonb_array_elements(p_familia -> 'personas') with ordinality as n (p, i)
          join jsonb_array_elements(v_actual -> 'personas') with ordinality as a (p, i) using (i)
          where (n.p - 'mesaId') <> (a.p - 'mesaId')
            or (n.p -> 'mesaId' is distinct from a.p -> 'mesaId' and coalesce(n.p -> 'mesaId', 'null'::jsonb) <> 'null'::jsonb)
        ) then
        raise exception 'familia_invalida';
      end if;
      update public.familias set datos = p_familia, actualizado = now()
      where evento_id = v_evento and codigo = v_codigo;
    else
      -- Confirmó sin enlace: una familia nueva, sin mesa.
      if p_familia ->> 'grupo' is distinct from 'Confirmó sin enlace'
        or v_pases not between 1 and 12
        or length(coalesce(p_familia ->> 'nombre', '')) not between 1 and 120
        or v_codigo !~ '^[A-Z2-9]{6,8}$'
        or exists (select 1 from jsonb_array_elements(p_familia -> 'personas') p where coalesce(p -> 'mesaId', 'null'::jsonb) <> 'null'::jsonb)
        or (select count(*) from public.familias where evento_id = v_evento) >= 3000 then
        raise exception 'familia_invalida';
      end if;
      insert into public.familias (id, evento_id, codigo, datos) values (p_familia ->> 'id', v_evento, v_codigo, p_familia);
    end if;
    v_familia := p_familia ->> 'id';
  elsif v_codigo <> '' then
    select datos ->> 'id' into v_familia from public.familias where evento_id = v_evento and codigo = v_codigo;
  end if;

  for x in select * from jsonb_array_elements(coalesce(p_actividad, '[]'::jsonb)) loop
    if x ->> 'eventoId' is distinct from v_evento or x ->> 'familiaId' is distinct from v_familia
      or coalesce(x ->> 'tipo', '') not in ('apertura', 'confirmacion', 'no_asiste', 'mensaje', 'familia')
      or length(coalesce(x ->> 'texto', '')) > 200 or coalesce(x ->> 'id', '') !~ '^act_' then
      raise exception 'actividad_invalida';
    end if;
    insert into public.actividad (id, evento_id, datos) values (x ->> 'id', v_evento, x) on conflict (id) do nothing;
  end loop;

  for x in select * from jsonb_array_elements(coalesce(p_mensajes, '[]'::jsonb)) loop
    if x ->> 'eventoId' is distinct from v_evento or x ->> 'familiaId' is distinct from v_familia
      or length(coalesce(x ->> 'texto', '')) not between 1 and 500 or length(coalesce(x ->> 'autor', '')) > 120
      or coalesce(x ->> 'id', '') !~ '^msg_'
      or (select count(*) from public.mensajes where evento_id = v_evento) >= 5000 then
      raise exception 'mensaje_invalido';
    end if;
    insert into public.mensajes (id, evento_id, datos) values (x ->> 'id', v_evento, x) on conflict (id) do nothing;
  end loop;
end;
$$;
