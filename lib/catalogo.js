// Catálogo curado de apps removíveis (apenas para o usuário 0 — reversível).
// nivel: 'seguro' = sem efeito colateral relevante; 'opcional' = só remova se não usa.
const BLOAT = [
  // Facebook / parceiros pré-instalados
  ['com.facebook.katana', 'Facebook', 'seguro', 'App do Facebook pré-instalado'],
  ['com.facebook.appmanager', 'Facebook App Manager', 'seguro', 'Atualizador do Facebook em segundo plano'],
  ['com.facebook.services', 'Facebook Services', 'seguro', 'Serviço do Facebook em segundo plano'],
  ['com.facebook.system', 'Facebook App Installer', 'seguro', 'Instalador do Facebook'],
  ['com.microsoft.skydrive', 'OneDrive', 'seguro', 'Nuvem da Microsoft'],
  ['com.microsoft.office.officehubrow', 'Microsoft 365', 'seguro', 'Office pré-instalado'],
  ['com.linkedin.android', 'LinkedIn', 'seguro', 'LinkedIn pré-instalado'],
  ['com.netflix.partner.activation', 'Netflix Activation', 'seguro', 'Serviço de ativação Netflix'],
  ['com.google.android.videos', 'Google TV / Play Filmes', 'seguro', 'Loja de filmes do Google'],
  // Samsung extras
  ['com.samsung.android.arzone', 'AR Zone', 'seguro', 'Realidade aumentada'],
  ['com.samsung.android.ardrawing', 'AR Doodle', 'seguro', 'Desenho em AR'],
  ['com.samsung.android.aremoji', 'AR Emoji', 'seguro', 'Emojis em AR'],
  ['com.samsung.android.aremojieditor', 'AR Emoji Editor', 'seguro', 'Editor de AR Emoji'],
  ['com.samsung.android.livestickers', 'Live Stickers', 'seguro', 'Stickers animados da câmera'],
  ['com.samsung.android.stickercenter', 'Sticker Center', 'seguro', 'Central de stickers'],
  ['com.samsung.android.app.spage', 'Samsung Free', 'seguro', 'Painel de notícias à esquerda da tela inicial'],
  ['com.samsung.android.app.tips', 'Dicas Samsung', 'seguro', 'App de dicas'],
  ['com.samsung.android.game.gamehome', 'Game Launcher', 'seguro', 'Central de jogos'],
  ['com.samsung.android.game.gametools', 'Game Tools', 'seguro', 'Ferramentas durante jogos'],
  ['com.samsung.android.bixby.agent', 'Bixby Voice', 'seguro', 'Assistente Bixby'],
  ['com.samsung.android.bixby.wakeup', 'Bixby Wakeup', 'seguro', 'Escuta de "Hi Bixby"'],
  ['com.samsung.android.visionintelligence', 'Bixby Vision', 'seguro', 'Reconhecimento pela câmera'],
  ['com.samsung.android.bixbyvision.framework', 'Bixby Vision Framework', 'seguro', 'Base do Bixby Vision'],
  ['com.samsung.android.kidsinstaller', 'Samsung Kids', 'seguro', 'Instalador do modo Kids'],
  ['com.sec.android.app.kidshome', 'Samsung Kids Home', 'seguro', 'Tela do modo Kids'],
  ['com.samsung.android.app.watchmanagerstub', 'Galaxy Wearable (stub)', 'seguro', 'Atalho para relógio Galaxy'],
  ['com.samsung.android.mateagent', 'Galaxy Friends', 'seguro', 'Acessórios Galaxy'],
  ['com.samsung.android.service.peoplestripe', 'Edge People', 'seguro', 'Contatos no painel lateral'],
  ['com.samsung.android.app.dressroom', 'Wallpapers Samsung', 'seguro', 'Loja de papéis de parede'],
  // Opcionais
  ['com.samsung.android.voc', 'Samsung Members', 'opcional', 'Suporte/comunidade Samsung'],
  ['com.sec.android.app.sbrowser', 'Samsung Internet', 'opcional', 'Navegador Samsung (só se usa Chrome)'],
  ['com.samsung.android.spay', 'Samsung Pay/Wallet', 'opcional', 'Pagamentos por aproximação Samsung'],
  ['com.samsung.android.samsungpass', 'Samsung Pass', 'opcional', 'Gerenciador de senhas Samsung'],
  ['com.samsung.android.app.routines', 'Modos e Rotinas', 'opcional', 'Automação Samsung'],
  ['com.samsung.android.forest', 'Bem-estar digital Samsung', 'opcional', 'Tempo de tela / controle parental'],
  ['com.samsung.android.scloud', 'Samsung Cloud', 'opcional', 'Backup na nuvem Samsung'],
  ['com.samsung.android.smartswitchassistant', 'Smart Switch Assistant', 'opcional', 'Transferência de celular antigo'],
  ['com.google.android.apps.youtube.music', 'YouTube Music', 'opcional', 'Só se não usa'],
  ['com.google.android.apps.tachyon', 'Google Meet', 'opcional', 'Só se não usa'],
  ['com.samsung.android.da.daagent', 'Dual Messenger', 'opcional', 'WhatsApp duplo, etc.'],
].map(([pkg, nome, nivel, desc]) => ({ pkg, nome, nivel, desc }));

// Nunca tocar — mesmo se pedido.
const BLOQUEADOS = [
  /^android$/, /^com\.android\.(systemui|phone|settings|shell|providers\..*|bluetooth|vending|server\..*|networkstack.*|permissioncontroller|packageinstaller)$/,
  /^com\.google\.android\.(gms|gsf|packageinstaller|permissioncontroller)/, /^com\.android\.vending$/,
  /^com\.sec\.android\.app\.launcher$/, /^com\.samsung\.android\.(honeyboard|dialer|messaging|incallui|mobileservice|knox.*|lool|providers.*|biometrics.*|server.*|networkstack.*)$/,
  /^com\.sec\.(imsservice|ims|epdg|phone)/, /^com\.samsung\.android\.(app\.telephonyui|telephony.*)$/,
];
const bloqueado = (pkg) => BLOQUEADOS.some((r) => r.test(pkg));

// Ajustes de configuração (reversíveis — valor anterior é salvo).
const AJUSTES = [
  { id: 'anim', nome: 'Animações em 0.5x', cat: 'desempenho', ganho: 'Alto (sensação de velocidade)', risco: 'Nenhum',
    desc: 'Deixa aberturas e transições 2x mais rápidas.',
    sets: [['global', 'window_animation_scale', '0.5'], ['global', 'transition_animation_scale', '0.5'], ['global', 'animator_duration_scale', '0.5']] },
  { id: 'wifiscan', nome: 'Desligar busca Wi-Fi contínua', cat: 'servicos', ganho: 'Baixo/Médio', risco: 'Localização um pouco menos precisa',
    desc: 'Impede o celular de procurar redes Wi-Fi o tempo todo para localização.',
    sets: [['global', 'wifi_scan_always_enabled', '0']] },
  { id: 'blescan', nome: 'Desligar busca Bluetooth contínua', cat: 'servicos', ganho: 'Baixo/Médio', risco: 'Localização um pouco menos precisa',
    desc: 'Impede varredura Bluetooth constante.',
    sets: [['global', 'ble_scan_always_enabled', '0']] },
  { id: 'nearby', nome: 'Desligar busca de dispositivos próximos', cat: 'servicos', ganho: 'Baixo', risco: 'Nenhum',
    desc: 'Para de procurar TVs/dispositivos Samsung por perto.',
    sets: [['system', 'nearby_scanning_enabled', '0']] },
  { id: 'ramplus', nome: 'Desligar RAM Plus', cat: 'desempenho', ganho: 'Médio (menos travadas)', risco: 'Nenhum — exige reiniciar',
    desc: 'RAM Plus usa o armazenamento (lento em modelos de entrada) como memória. Experimental via ADB: confira depois em Manutenção do dispositivo > Memória > RAM Plus.',
    sets: [['global', 'ram_expand_size', '0']] },
];

// Ações sem estado (não precisam desfazer).
const ACOES = [
  { id: 'compile', nome: 'Recompilar todos os apps', cat: 'desempenho', ganho: 'Alto (apps abrem mais rápido)', risco: 'Nenhum — demora 10 a 40 min',
    desc: 'Força a otimização ART de todos os apps (speed-profile). Deixe o celular no cabo.' },
  { id: 'cache', nome: 'Limpar cache de todos os apps', cat: 'manutencao', ganho: 'Médio (libera espaço)', risco: 'Nenhum — nada pessoal é apagado',
    desc: 'Remove arquivos temporários de todos os apps.' },
  { id: 'killall', nome: 'Encerrar processos em segundo plano', cat: 'manutencao', ganho: 'Imediato', risco: 'Nenhum',
    desc: 'Fecha apps parados na memória agora.' },
];

module.exports = { BLOAT, AJUSTES, ACOES, bloqueado };
