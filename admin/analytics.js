async function loadSiteAnalytics() {
 const status = document.getElementById('analyticsStatus');
 const content = document.getElementById('analyticsContent');
 content.hidden = true;
 if (currentUserPermission?.role !== 'super_admin') { status.textContent = 'Área exclusiva do Super Admin.'; return; }
 status.textContent = 'Carregando atividade do site…';
 try {
  const { data, error } = await supabaseClient.auth.getSession();
  if (error || !data.session) throw new Error('Entre novamente para consultar as métricas.');
  const response = await fetch(`/api/analytics-summary?days=${document.getElementById('analyticsPeriod').value}`, { headers: { Authorization: `Bearer ${data.session.access_token}` }, cache: 'no-store' });
  if (!response.ok) throw new Error(response.status === 503 ? 'Coleta ainda indisponível. Ative a integração conforme o guia METRICAS.md.' : 'Não foi possível consultar as métricas. Verifique sua sessão e tente novamente.');
  const summary = await response.json();
  const cards = [['Visitas',summary.visits],['Páginas exploradas',summary.page_views],['Cliques em Copiar IP',summary.copy_ip],['Desafios iniciados',summary.easter_started],['Cristais encontrados',summary.crystals],['Segredos completos',summary.easter_completed]];
  const grid = document.getElementById('analyticsCards'); grid.replaceChildren();
  cards.forEach(([label, value]) => {
   const card = document.createElement('div'); card.className = 'analytics-card';
   const number = document.createElement('strong'); number.textContent = Number(value || 0).toLocaleString('pt-BR');
   const title = document.createElement('span'); title.textContent = label;
   card.append(number,title); grid.append(card);
  });
  const daily = document.getElementById('analyticsDaily'); daily.replaceChildren();
  const days = Number(document.getElementById('analyticsPeriod').value);
  const today = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Fortaleza' }));
  const maximum = Math.max(1, ...summary.daily.map(row => Number(row.visits)));
  for (let offset = days-1; offset >= 0; offset--) {
   const date = new Date(today); date.setDate(date.getDate()-offset);
   const iso = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
   const visits = Number(summary.daily.find(row => row.day === iso)?.visits || 0);
   const bar = document.createElement('div'); bar.className = 'analytics-bar';
   bar.style.setProperty('--bar-height',`${Math.max(2,visits/maximum*100)}%`);
   bar.title = `${date.toLocaleDateString('pt-BR')}: ${visits} visitas`;
   bar.setAttribute('role','img'); bar.setAttribute('aria-label',bar.title); daily.append(bar);
  }
  const pages = document.getElementById('analyticsPages'); pages.replaceChildren();
  summary.pages.forEach(row => {
   const item = document.createElement('li'); item.textContent = `${row.section_id}: ${Number(row.views).toLocaleString('pt-BR')} visualizações`; pages.append(item);
  });
  if (!summary.pages.length) pages.textContent = 'Nenhuma página registrada neste período.';
  status.textContent = 'Dados do período selecionado · horário de Fortaleza. Visitas representam sessões neste navegador, não pessoas únicas. A coleta respeita Não Rastrear e o sinal global de privacidade.';
  content.hidden = false;
 } catch(error) { status.textContent = error.message; }
}
document.addEventListener('DOMContentLoaded', () => {
 document.getElementById('analyticsPeriod').addEventListener('change',loadSiteAnalytics);
 document.getElementById('analyticsRefresh').addEventListener('click',loadSiteAnalytics);
});
