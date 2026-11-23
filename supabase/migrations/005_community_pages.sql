create table public.rules (
  id bigint generated always as identity primary key,
  category text not null default 'Geral' check (char_length(trim(category)) between 2 and 40),
  title text not null check (char_length(trim(title)) between 3 and 90),
  body text not null check (char_length(trim(body)) between 3 and 600),
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.faq (
  id bigint generated always as identity primary key,
  question text not null check (char_length(trim(question)) between 3 and 140),
  answer text not null check (char_length(trim(answer)) between 3 and 800),
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.staff_members (
  id bigint generated always as identity primary key,
  minecraft_username text not null unique check (minecraft_username ~ '^[A-Za-z0-9_.]{3,16}$'),
  role text not null check (char_length(trim(role)) between 2 and 40),
  description text check (description is null or char_length(description) <= 200),
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.vote_links (
  id bigint generated always as identity primary key,
  name text not null check (char_length(trim(name)) between 2 and 60),
  url text not null check (url ~ '^https://[^ ]+$'),
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['rules','faq','staff_members','vote_links'] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.log_admin_action()', t || '_audit', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to anon, authenticated using (is_published or public.is_admin())', t || '_read', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t || '_admin_write', t);
  end loop;
end $$;

-- Starter content. Edit or replace from the admin panel.
insert into public.rules (category, title, body, sort_order) values
('Convivência', 'Respeite todos os jogadores', 'Sem ofensas, discriminação, assédio ou provocações. A comunidade é para todos se divertirem.', 10),
('Convivência', 'Sem spam ou divulgação', 'Não faça spam no chat nem divulgue outros servidores, sites ou serviços.', 20),
('Jogo justo', 'Proibido usar hacks e mods de vantagem', 'Clientes com X-ray, fly, kill aura ou qualquer vantagem injusta resultam em banimento.', 30),
('Jogo justo', 'Sem exploits e duplicação de itens', 'Bugs devem ser reportados à staff. Usar falhas para ganhar vantagem é punido.', 40),
('Construção', 'Não destrua construções de outros', 'Griefing e roubo em áreas protegidas não são permitidos. Use claims para proteger sua base.', 50),
('Construção', 'Construa com responsabilidade', 'Evite máquinas que causem lag excessivo e construções ofensivas.', 60);

insert into public.faq (question, answer, sort_order) values
('Posso jogar pelo celular ou console?', 'Sim. O servidor aceita Minecraft Java (1.21.1+) e Bedrock (última versão) juntos, no mesmo mundo.', 10),
('Qual é o IP do servidor?', 'Java: jogar.fr32survival.com. Bedrock: o mesmo IP, com a porta 10062.', 20),
('Como verifico meu perfil de jogador?', 'Crie uma conta no site, abra seu perfil em Jogadores, clique em "Este perfil é meu" e digite o comando mostrado dentro do jogo.', 30),
('Como funcionam as temporadas?', 'O mundo recomeça periodicamente. Cada temporada tem suas construções registradas na galeria e seus destaques no ranking.', 40),
('Como falo com a staff?', 'Pelo Discord oficial do servidor.', 50);

insert into public.staff_members (minecraft_username, role, description, sort_order) values
('fabiofr32', 'Dono', 'Fundador do FR32SURVIVAL e responsável pela comunidade.', 10),
('KellCerejinha', 'Dona', 'Dona do servidor e presença forte na comunidade.', 20),
('juninww7', 'Admin', 'Administrador e jogador veterano do survival.', 30);
