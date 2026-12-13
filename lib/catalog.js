// Catálogo fixo: idiomas, planos, mascotes e cenários de conversa.

export const LANGUAGES = {
  en: { name: "Inglês", native: "English", voice: "en-US", flag: "EN" },
  es: { name: "Espanhol", native: "Español", voice: "es-ES", flag: "ES" },
  fr: { name: "Francês", native: "Français", voice: "fr-FR", flag: "FR" },
  it: { name: "Italiano", native: "Italiano", voice: "it-IT", flag: "IT" },
  de: { name: "Alemão", native: "Deutsch", voice: "de-DE", flag: "DE" },
};
export const LANG_CODES = Object.keys(LANGUAGES);
export const LEVELS = ["iniciante", "intermediario", "avancado"];

// Limites são aplicados NO SERVIDOR — o front só mostra.
export const PLANS = {
  free: {
    name: "Essencial",
    price: 0,
    tagline: "Para começar a falar hoje.",
    aiPerDay: 15,
    languages: 1,
    customCards: 50,
    modes: ["livre", "girias"],
    slowListening: false,
    perks: ["15 mensagens/dia com o mascote", "1 idioma ativo", "Gírias e fala real", "Memorização inteligente", "Todos os mascotes"],
  },
  plus: {
    name: "Atelier",
    price: 1990,
    tagline: "Para quem quer constância.",
    aiPerDay: 150,
    languages: 3,
    customCards: 500,
    modes: ["livre", "girias", "situacoes"],
    slowListening: true,
    perks: ["150 mensagens/dia", "3 idiomas", "Situações reais (café, aeroporto, entrevista…)", "Listening em câmera lenta", "500 cartões próprios"],
  },
  pro: {
    name: "Couture",
    price: 3990,
    tagline: "Fluência sem limites.",
    aiPerDay: 600,
    languages: 5,
    customCards: 5000,
    modes: ["livre", "girias", "situacoes", "sotaques"],
    slowListening: true,
    perks: ["600 mensagens/dia", "Todos os idiomas", "Modo sotaques regionais", "Relatório detalhado de pronúncia", "Cartões ilimitados*"],
  },
};
export const PLAN_IDS = Object.keys(PLANS);

export const MODES = {
  livre: { name: "Conversa livre", hint: "Papo do dia a dia, no seu ritmo." },
  girias: { name: "Gírias & fala real", hint: "Como a galera fala de verdade." },
  situacoes: { name: "Situações", hint: "Café, aeroporto, entrevista, médico, date." },
  sotaques: { name: "Sotaques", hint: "Diferenças entre regiões e países." },
};

export const SCENARIOS = ["cafe", "aeroporto", "entrevista", "medico", "date", "festa", "mercado", "hotel"];

// Mascotes — todos liberados em todos os planos (representatividade não é premium).
// `look` descreve como o front desenha o avatar em SVG.
export const MASCOTS = [
  { id: "zuri", name: "Zuri", who: "Mulher negra, estilista", vibe: "confiante, engraçada e direta", pitch: 1.1,
    look: { kind: "person", skin: "#6b3f26", hair: "afro", hairColor: "#1b1110", top: "#ff3d7f", extra: ["hoops"] } },
  { id: "kofi", name: "Kofi", who: "Homem negro, produtor musical", vibe: "tranquilo, gente boa, adora música", pitch: 0.85,
    look: { kind: "person", skin: "#5a3520", hair: "locs", hairColor: "#140d0a", top: "#1f1f1f", extra: ["glasses", "beard"] } },
  { id: "nia", name: "Nia", who: "Menina negra de 9 anos", vibe: "curiosa, animada e muito paciente", pitch: 1.45,
    look: { kind: "person", child: true, skin: "#7a4a2e", hair: "puffs", hairColor: "#1b1110", top: "#ffd23f", extra: ["freckles"] } },
  { id: "theo", name: "Theo", who: "Menino de 10 anos, gamer", vibe: "brincalhão, explica com exemplos de jogos", pitch: 1.35,
    look: { kind: "person", child: true, skin: "#c08a5b", hair: "curly", hairColor: "#3b2416", top: "#3d7bff", extra: [] } },
  { id: "amira", name: "Amira", who: "Mulher muçulmana, engenheira", vibe: "calma, organizada e encorajadora", pitch: 1.05,
    look: { kind: "person", skin: "#b9825a", hair: "hijab", hairColor: "#2b2b2b", top: "#7a5cff", extra: [] } },
  { id: "ren", name: "Ren", who: "Pessoa não-binária, DJ", vibe: "criativa, ama gírias e cultura pop", pitch: 1.0,
    look: { kind: "person", skin: "#f0c8a0", hair: "undercut", hairColor: "#c6ff3d", top: "#111111", extra: ["piercing"] } },
  { id: "cida", name: "Dona Cida", who: "Senhora de 72 anos, professora aposentada", vibe: "carinhosa, sábia, conta histórias", pitch: 1.0,
    look: { kind: "person", skin: "#8d5a3b", hair: "silverbob", hairColor: "#d9d9d9", top: "#2f8f6b", extra: ["glasses", "pearls"] } },
  { id: "rafa", name: "Rafa", who: "Homem cadeirante, atleta paralímpico", vibe: "motivador, competitivo e divertido", pitch: 0.9,
    look: { kind: "person", skin: "#a8714a", hair: "buzz", hairColor: "#1b1110", top: "#ff6a00", extra: ["wheelchair", "beard"] } },
  { id: "mei", name: "Mei", who: "Mulher asiática, chef", vibe: "detalhista, fala de comida o tempo todo", pitch: 1.15,
    look: { kind: "person", skin: "#f2d0a9", hair: "bun", hairColor: "#111111", top: "#e8e1d4", extra: [] } },
  { id: "iara", name: "Iara", who: "Mulher indígena brasileira, bióloga", vibe: "serena, ama a natureza e viagens", pitch: 1.05,
    look: { kind: "person", skin: "#a0673f", hair: "longstraight", hairColor: "#0f0b09", top: "#c2410c", extra: [] } },
  { id: "leo", name: "Leo", who: "Homem surdo oralizado, designer", vibe: "visual, usa exemplos e é muito claro", pitch: 0.95,
    look: { kind: "person", skin: "#e5b48c", hair: "wavy", hairColor: "#6b4226", top: "#0ea5a4", extra: ["hearingaid"] } },
  { id: "bolota", name: "Bolota", who: "Capivara mais zen do mundo", vibe: "relaxada, nunca julga erro nenhum", pitch: 0.8,
    look: { kind: "capybara" } },
  { id: "lumi", name: "Lumi", who: "Raposa fashionista", vibe: "esperta, fofoqueira e cheia de estilo", pitch: 1.25,
    look: { kind: "fox" } },
  { id: "juju", name: "Juju", who: "Coruja nerd da gramática (mas desencanada)", vibe: "explica o porquê das coisas", pitch: 1.1,
    look: { kind: "owl" } },
];
export const MASCOT_IDS = MASCOTS.map((m) => m.id);
