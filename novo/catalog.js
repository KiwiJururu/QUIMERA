// Quimera RPG, pp. 9–10 e 17–24. Linhagem não informa modalidades.
const NovoCatalog = {
  "masteries": {
    "CON": [
      {
        "level": 4,
        "name": "Casca Grossa",
        "text": "Desconfortos momentâneos como dor leve ou náusea não atrapalham seu desempenho."
      },
      {
        "level": 8,
        "name": "Corpo Resiliente",
        "text": "Desconfortos persistentes como frio, calor ou início de exaustão não penalizam suas ações."
      },
      {
        "level": 12,
        "name": "Ritmo Constante",
        "text": "Efeitos físicos negativos levam mais tempo para se manifestar por completo."
      },
      {
        "level": 16,
        "name": "Persistência Física",
        "text": "Mesmo em estado Crítico, continua funcional enquanto houver condição mínima para agir; não perde ação quando entra em estado Crítico."
      }
    ],
    "FOR": [
      {
        "level": 4,
        "name": "Pulso Firme",
        "text": "Testes de força explosiva tornam-se mais fáceis sem alterar a CD de ataques."
      },
      {
        "level": 8,
        "name": "Fibrado",
        "text": "Ignora penalidades de Sobrecarregado e desgaste por esforço físico cotidiano."
      },
      {
        "level": 12,
        "name": "Bodylifter",
        "text": "Empurrar, erguer ou arrombar estruturas frágeis dispensa testes sem oposição ativa."
      },
      {
        "level": 16,
        "name": "Muralha",
        "text": "Sua presença corporal impõe pressão física constante para bloquear passagens."
      }
    ],
    "DES": [
      {
        "level": 4,
        "name": "Mãos Ágeis",
        "text": "Ações motoras simples como sacar, pegar ou lançar raramente exigem teste."
      },
      {
        "level": 8,
        "name": "Coordenação Básica",
        "text": "Equilíbrio simples e manuseio rápido cotidiano dispensam testes."
      },
      {
        "level": 12,
        "name": "Movimento Adaptável",
        "text": "Ambientes irregulares ou apertados não colocam você em desvantagem."
      },
      {
        "level": 16,
        "name": "Fluidez Natural",
        "text": "Sua movimentação não chama atenção negativa nem cria aberturas óbvias."
      }
    ],
    "INT": [
      {
        "level": 4,
        "name": "CDF",
        "text": "Análises de ciências básicas não exigem teste."
      },
      {
        "level": 8,
        "name": "Nerdola",
        "text": "Análises de ciências intermediárias não exigem teste."
      },
      {
        "level": 12,
        "name": "Analista de Campo",
        "text": "Uma vez por cena, descobre uma vulnerabilidade lógica no inimigo ou cenário sem teste."
      },
      {
        "level": 16,
        "name": "Mestre da Gambiarra",
        "text": "Construções improvisadas e mecânica intermediária dispensam teste com tempo e material."
      }
    ],
    "PER": [
      {
        "level": 4,
        "name": "Bala na Agulha",
        "text": "Testes básicos de precisão têm a CD reduzida em -2 e iniciativa recebe Trunfo."
      },
      {
        "level": 8,
        "name": "Atenção Ativa",
        "text": "Detalhes evidentes do ambiente raramente passam despercebidos."
      },
      {
        "level": 12,
        "name": "Leitura do Ambiente",
        "text": "Ao entrar em cena nova, recebe informações contextuais extras sem testar."
      },
      {
        "level": 16,
        "name": "Sexto Sentido",
        "text": "Torna-se imune às penalidades das condições Desatento e Surpreso."
      }
    ],
    "CAR": [
      {
        "level": 4,
        "name": "Charlatão",
        "text": "Percebe a intenção de alguém despreparado sem precisar testar."
      },
      {
        "level": 8,
        "name": "Boa Pinta",
        "text": "Mentir para alguém com poucas informações normalmente dispensa rolagem."
      },
      {
        "level": 12,
        "name": "Popular",
        "text": "Interações sociais simples não exigem teste e descobrir informações guardadas têm CD menor."
      },
      {
        "level": 16,
        "name": "Popstar",
        "text": "Fascinar ou cativar alvos mundanos normalmente não exige rolagem."
      }
    ],
    "ESP": [
      {
        "level": 4,
        "name": "Místico",
        "text": "Facilidade para identificar presenças paranormais em seres e objetos."
      },
      {
        "level": 8,
        "name": "Sensitivo",
        "text": "Fenômenos espirituais ou energéticos raramente passam despercebidos."
      },
      {
        "level": 12,
        "name": "Esotérico",
        "text": "Manifestações ocultas intermediárias não exigem teste para serem compreendidas."
      },
      {
        "level": 16,
        "name": "Transcendente",
        "text": "Sua aura interfere no equilíbrio ao redor, dificultando invasões mentais."
      }
    ],
    "LIN": [
      {
        "level": 4,
        "name": "Metabolismo Controlado",
        "text": "Consegue desacelerar ou acelerar funções orgânicas à vontade, reduzindo o consumo de ar, água e comida à metade ou estancando sangramentos leves sem gastar ações."
      },
      {
        "level": 8,
        "name": "Adaptação Biológica",
        "text": "Ajusta-se a atmosferas hostis, gravidade alterada ou temperaturas extremas sem penalidades."
      },
      {
        "level": 12,
        "name": "Fisiologia Superior",
        "text": "Imune a doenças e toxinas terrestres comuns; manifesta adaptações menores sem gastar PD."
      },
      {
        "level": 16,
        "name": "Ápice Evolutivo",
        "text": "Ignora penalidades de ambiente extremo e reduz em 1 o custo de PD de poderes biológicos."
      }
    ],
    "EXI": [
      {
        "level": 4,
        "name": "Poltergeist",
        "text": "Sua manifestação física é firme; efeitos simples de banimento e selamento não desfazem sua forma."
      },
      {
        "level": 8,
        "name": "Densidade Etérea",
        "text": "Altera a própria solidez fora de combate, atravessando frestas ou barreiras sem gastar PD."
      },
      {
        "level": 12,
        "name": "Núcleo Inabalável",
        "text": "Ignora penalidades leves de supressão ambiental ou drenagem passiva."
      },
      {
        "level": 16,
        "name": "Presença Absoluta",
        "text": "Ignora a perda de ações do marco Crítico mesmo à beira de dissipar."
      }
    ]
  },
  "catalog": [
    {
      "key": "CON",
      "name": "Dama de Aço",
      "items": [
        {
          "name": "Luta no Chão",
          "type": "Passiva",
          "text": "Não sofre penalidades por estar Caído e recebe Trunfo para derrubar inimigos."
        },
        {
          "name": "Pede pra Sair",
          "type": "Passiva",
          "text": "Alvos Agarrados por você só escapam gastando uma ação inteira ou com ajuda externa."
        },
        {
          "name": "Garra de Caranguejo",
          "type": "Ativa",
          "text": "Recebe Trunfo contra desarmes e para manter objetos, alvos ou superfícies firmes sob impacto."
        }
      ]
    },
    {
      "key": "CON",
      "name": "Olímpico",
      "items": [
        {
          "name": "Quarterback",
          "type": "Ativa",
          "text": "Avança em linha reta quebrando obstáculos leves e recebe Trunfo para derrubar alvos até um tamanho acima do seu."
        },
        {
          "name": "Corpo Mole",
          "type": "Passiva",
          "text": "Recebe Trunfo em contorcionismo, espaços apertados e tentativas de escapar de contenções."
        },
        {
          "name": "Hiper Denso",
          "type": "Passiva",
          "text": "Recebe Trunfo para estancar sangramentos e resistir a fraturas, esmagamentos e lesões estruturais."
        }
      ]
    },
    {
      "key": "CON",
      "name": "Nervos de Aço",
      "items": [
        {
          "name": "Duro de Matar",
          "type": "Passiva",
          "text": "Na primeira vez em que entrar em Morrendo na cena, estabiliza automaticamente com 1 PV e ignora o primeiro Ferimento."
        },
        {
          "name": "Calejado",
          "type": "Ativa",
          "text": "Aceita um golpe corpo a corpo reduzindo o dano com sua RD padrão para realizar um contra-ataque imediato."
        },
        {
          "name": "Vaso Ruim",
          "type": "Passiva",
          "text": "Retarda em 1 turno efeitos físicos contínuos (veneno, doença, exaustão, sangramento) e ameniza seu estágio inicial."
        }
      ]
    },
    {
      "key": "CON",
      "name": "Primitivo",
      "items": [
        {
          "name": "Instinto de Sobrevivência",
          "type": "Passiva",
          "text": "Recebe Trunfo em testes físicos no marco Ferido e Trunfo Extremo no marco Crítico."
        },
        {
          "name": "Peso Pesado",
          "type": "Passiva",
          "text": "Recebe Trunfo contra ser derrubado ou arremessado e reduz distâncias de queda ou empurrão pela metade."
        },
        {
          "name": "Segurar",
          "type": "Ativa",
          "text": "Entra em guarda fixa até o próximo turno sem se deslocar, reduzindo o primeiro acerto recebido na CON inteira ou anulando efeitos extras de impacto."
        }
      ]
    },
    {
      "key": "FOR",
      "name": "Brutal",
      "items": [
        {
          "name": "Ataque Poderoso",
          "type": "Ativa",
          "text": "Ao declarar este ataque corpo a corpo, sofre Revés no acerto; se acertar, maximiza o maior dado de perícia no dano, soma FOR ao dano fixo e reduz em 2 o Limiar de Quebra do alvo."
        },
        {
          "name": "Ataque Imprudente",
          "type": "Ativa",
          "text": "Inimigos recebem Trunfo contra você até seu próximo turno, mas seu golpe aplica Empurrar, Derrubar, Desarmar ou Quebrar automaticamente em caso de acerto."
        },
        {
          "name": "Ataque Devastador",
          "type": "Ativa",
          "text": "Seus golpes amplos não dividem dano entre múltiplos alvos e ganham +1,5m de alcance."
        }
      ]
    },
    {
      "key": "FOR",
      "name": "Quebra-Queixo",
      "items": [
        {
          "name": "Mestre da Quebra",
          "type": "Ativa",
          "text": "Causa +4 de dano fixo ao focar ataques em destruir armas, armaduras, escudos ou estruturas."
        },
        {
          "name": "Onda de Choque",
          "type": "Ativa",
          "text": "Reduz o dano corpo a corpo pela metade para atingir todos os alvos adjacentes ao alvo principal e aplicar a condição Desestabilizado."
        },
        {
          "name": "Trinca Ferro",
          "type": "Reativa",
          "text": "Ao Aparar, aceita metade do dano para devolver a outra metade diretamente ao Limiar de Quebra da arma inimiga ou ao atacante desarmado."
        }
      ]
    },
    {
      "key": "FOR",
      "name": "Brutamonte",
      "items": [
        {
          "name": "Mestre do Agarrão",
          "type": "Passiva",
          "text": "Agarra com apenas uma mão e pode iniciar um Agarrão gratuito ao acertar um ataque desarmado."
        },
        {
          "name": "Fomento Corporal",
          "type": "Passiva",
          "text": "Recebe Trunfo em disputas diretas de Força contra inimigos ou obstáculos físicos."
        },
        {
          "name": "Bárbaro",
          "type": "Passiva",
          "text": "Arremessa objetos pesados com facilidade, concedendo +3 de dano fixo ao impacto."
        }
      ]
    },
    {
      "key": "FOR",
      "name": "Bala de Canhão",
      "items": [
        {
          "name": "Ação Explosiva",
          "type": "Ativa",
          "text": "Gasta 2 Ações para realizar uma ação física com Trunfo e +1 Progresso."
        },
        {
          "name": "Pancadão",
          "type": "Passiva",
          "text": "Todo Sucesso Brilhante em ataques corpo a corpo aplica automaticamente a condição Atordoado."
        },
        {
          "name": "Reflexo de Atleta",
          "type": "Reativa",
          "text": "Cancela uma ação declarada antes de rolar para transformá-la em Esquivar; se obtiver Sucesso Brilhante, deixa o atacante Surpreso."
        }
      ]
    },
    {
      "key": "DES",
      "name": "Hiperativo",
      "items": [
        {
          "name": "Ação em Movimento",
          "type": "Passiva",
          "text": "Realiza ações enquanto se desloca por até metade do seu deslocamento sem sofrer Revés."
        },
        {
          "name": "Pula Catraca",
          "type": "Passiva",
          "text": "Ignora terreno difícil urbano, ganha Trunfo em acrobacias e Trunfo Extremo para transpor obstáculos médios."
        },
        {
          "name": "Proativo",
          "type": "Passiva",
          "text": "Não sofre Revés por realizar ações multitarefa simultâneas."
        }
      ]
    },
    {
      "key": "DES",
      "name": "Atrás de Você",
      "items": [
        {
          "name": "Agora Você Me Vê",
          "type": "Passiva",
          "text": "Pode esconder-se mesmo observado utilizando cobertura mínima, ganhando Trunfo em sombras ou multidões."
        },
        {
          "name": "Rolamento Tático",
          "type": "Passiva",
          "text": "Enquanto estiver Caído, anula o Trunfo inimigo em ataques corpo a corpo e impede efeitos extras de disparos sem ângulo limpo."
        },
        {
          "name": "Esquiva Fabulosa",
          "type": "Passiva",
          "text": "Não perde REF nem reações por estar Surpreso ou Desatento contra ataques evitáveis."
        }
      ]
    },
    {
      "key": "DES",
      "name": "Nocaute",
      "items": [
        {
          "name": "Calcanhar de Aquiles",
          "type": "Ativa",
          "text": "Contra alvos nos marcos Ferido ou Crítico, ignora metade da RD ou aplica a condição Sangrando."
        },
        {
          "name": "Ataque Dominó",
          "type": "Ativa",
          "text": "Ao acertar um inimigo, emenda um ataque básico imediato contra outro alvo ao alcance (aplicando a penalidade de ataque múltiplo apenas no último golpe)."
        },
        {
          "name": "Desarmar Aprimorado",
          "type": "Passiva",
          "text": "Não sofre Revés ao usar a ação Desarmar e permite desarmar gratuitamente em contra-ataques."
        }
      ]
    },
    {
      "key": "DES",
      "name": "Nas Nuvens",
      "items": [
        {
          "name": "Pés de Dançarino",
          "type": "Passiva",
          "text": "Um raio de 2m ao seu redor torna-se terreno difícil para um inimigo escolhido e concede Trunfo ao aliado que flanquear esse alvo com você."
        },
        {
          "name": "Melhor Prevenir",
          "type": "Ativa",
          "text": "Reduz a eficácia ou o dano de uma ação pela metade para ganhar Trunfo na sua próxima reação."
        },
        {
          "name": "Movimento Sincronizado",
          "type": "Ativa",
          "text": "Escolhe um parceiro no combate; enquanto estiverem ao alcance um do outro, compartilham ações extras e contra-ataques."
        }
      ]
    },
    {
      "key": "INT",
      "name": "Favoritismo",
      "items": [
        {
          "name": "Ambiente Favorito",
          "type": "Passiva",
          "text": "Escolha um tipo de ambiente; você ignora terreno difícil e recebe Trunfo tático nele."
        },
        {
          "name": "Inimigo Favorito",
          "type": "Passiva",
          "text": "Escolha uma categoria de ameaça; você conhece seus padrões e explora um ponto cego por cena sem precisar testar."
        },
        {
          "name": "Arma Favorita",
          "type": "Passiva",
          "text": "Escolha uma categoria de arma; você utiliza Intelecto no lugar de Força ou Destreza nos testes de ataque com ela."
        }
      ]
    },
    {
      "key": "INT",
      "name": "Talento Natural",
      "items": [
        {
          "name": "É Jeito",
          "type": "Ativa",
          "text": "Antes de gastar PD, role 1d20 puro; em 15 ou mais, o custo de PD cai pela metade (ou zera em 20 natural)."
        },
        {
          "name": "Vivendo e Aprendendo",
          "type": "Ativa",
          "text": "Esquiva automaticamente sem rolar dados de um golpe ou manobra já presenciado na cena (até duas vezes por cena)."
        },
        {
          "name": "Memória Fotográfica",
          "type": "Passiva",
          "text": "Reconstrói mentalmente mapas, textos, rostos e cenas observadas sem precisar de teste."
        }
      ]
    },
    {
      "key": "INT",
      "name": "Espertalhão",
      "items": [
        {
          "name": "Eureka",
          "type": "Passiva",
          "text": "Após dedicar um turno ou cena analisando um mecanismo ou padrão lógico, compreende seu funcionamento sem testes."
        },
        {
          "name": "Pelos Meus Cálculos",
          "type": "Ativa",
          "text": "Usa Ciências ou Investigação para calcular trajetórias ou eventos imediatos com base em evidências físicas."
        },
        {
          "name": "Plano B",
          "type": "Ativa",
          "text": "Uma vez a cada dois turnos, transforma uma falha em Sucesso Parcial revelando um preparo simples prévio."
        }
      ]
    },
    {
      "key": "INT",
      "name": "Gênio",
      "items": [
        {
          "name": "Frio e Calculista",
          "type": "Passiva",
          "text": "Retarda em 1 turno o agravamento de condições mentais e Reflexos Mentais."
        },
        {
          "name": "Rotineiro",
          "type": "Passiva",
          "text": "Fora de combate, repete uma tarefa bem-sucedida mantendo o resultado anterior sem rolar novamente."
        },
        {
          "name": "Pronto Socorro",
          "type": "Passiva",
          "text": "Recebe Trunfo em testes de Cuidados para estabilizar aliados ou estancar sangramentos."
        }
      ]
    },
    {
      "key": "PER",
      "name": "Suricato",
      "items": [
        {
          "name": "Sentido Superior",
          "type": "Passiva",
          "text": "Imunidade a penalidades por estar flanqueado ou cercado por múltiplos atacantes."
        },
        {
          "name": "Pensa Rápido",
          "type": "Passiva",
          "text": "Recebe +1 Progresso na perícia de iniciativa e vence automaticamente empates na ordem de ação."
        },
        {
          "name": "Paranoico",
          "type": "Passiva",
          "text": "Recebe Trunfo Extremo em testes para prever emboscadas, armadilhas ou intenções ocultas."
        }
      ]
    },
    {
      "key": "PER",
      "name": "Analista",
      "items": [
        {
          "name": "Ponto Crítico",
          "type": "Ativa",
          "text": "Foca um ponto vital para aplicar condição debilitante; se acertar o mesmo alvo no próximo turno, soma o nível de Observação ao dano (se errar, fica Surpreso)."
        },
        {
          "name": "Mestre da Cópia",
          "type": "Ativa",
          "text": "Recebe Trunfo Extremo para replicar movimentos físicos ou marciais que acabou de presenciar."
        },
        {
          "name": "Duelista",
          "type": "Passiva",
          "text": "Em combate um contra um sem flanqueamento, ganha um contra-ataque imediato sempre que o oponente errar você."
        }
      ]
    },
    {
      "key": "PER",
      "name": "Predador",
      "items": [
        {
          "name": "Ouvido de Morcego",
          "type": "Passiva",
          "text": "Recebe Trunfo em Audição e localiza alvos atrás de paredes ou no escuro sem sofrer penalidade de Cego."
        },
        {
          "name": "Olhos Afiados",
          "type": "Passiva",
          "text": "Ignora penalidades de penumbra ou escuridão leve e ganha Trunfo em Visão sob luz plena."
        },
        {
          "name": "Olhos de Falcão",
          "type": "Ativa",
          "text": "Foca em um alvo visível na cena, ganhando Trunfo Extremo contra ele e sofrendo Revés contra outros alvos."
        }
      ]
    },
    {
      "key": "PER",
      "name": "Albatroz",
      "items": [
        {
          "name": "Tiro Certeiro",
          "type": "Ativa",
          "text": "Gastar 1 Ação Mirando concede Trunfo e +2 de dano fixo no próximo disparo."
        },
        {
          "name": "Vira-Lata",
          "type": "Passiva",
          "text": "Encontra sucatas, peças úteis e componentes improvisados em qualquer busca nas cenas."
        },
        {
          "name": "Explorador",
          "type": "Passiva",
          "text": "Recebe Trunfo para identificar rotas de fuga, caminhos seguros e coberturas superiores."
        }
      ]
    },
    {
      "key": "CAR",
      "name": "Superficial",
      "items": [
        {
          "name": "Atraente",
          "type": "Passiva",
          "text": "Recebe Trunfo na primeira interação social com desconhecidos quando sua aparência importar."
        },
        {
          "name": "Assustar",
          "type": "Passiva",
          "text": "Ao entrar em cena social, escolhe ser ignorado ou temido; Sucesso Brilhante em Intimidação aplica a condição Amedrontado."
        },
        {
          "name": "Fascinar",
          "type": "Ativa",
          "text": "Prende a atenção de um grupo pequeno, aplicando a condição Transe enquanto mantiver foco e ninguém sofrer dano."
        }
      ]
    },
    {
      "key": "CAR",
      "name": "Babaca",
      "items": [
        {
          "name": "Zombar",
          "type": "Ativa",
          "text": "Provoca um inimigo; se falhar em resistir, fica Desmoralizado por 2 turnos; se resistir, fica Furioso por 2 turnos."
        },
        {
          "name": "Protagonista",
          "type": "Passiva",
          "text": "Recebe Trunfo em ações de distração e, em caso de sucesso, concede Trunfo em furtividade aos aliados."
        },
        {
          "name": "Ele é Mais Apetitoso",
          "type": "Ativa",
          "text": "Ao Esquivar, redireciona o golpe para outro alvo adjacente ao alcance (exceto o próprio atacante)."
        }
      ]
    },
    {
      "key": "CAR",
      "name": "Empático",
      "items": [
        {
          "name": "Ombro Amigo",
          "type": "Ativa",
          "text": "Gasta 1 Ação para remover uma condição mental ou reduzir 1 nível de Pressão de um aliado; fora de combate, recebe Trunfo para acalmar."
        },
        {
          "name": "O que os Olhos Veem",
          "type": "Passiva",
          "text": "Coordena planos táticos silenciosos com aliados por olhares ou gestos sem gastar ações."
        },
        {
          "name": "O Coração Sente",
          "type": "Passiva",
          "text": "Recebe Trunfo para decifrar sentimentos, intenções reais e mensagens emocionais ocultas."
        }
      ]
    },
    {
      "key": "CAR",
      "name": "Molejo",
      "items": [
        {
          "name": "Coreografia",
          "type": "Passiva",
          "text": "Usa Carisma no lugar de Força ou Destreza em ataques corpo a corpo performáticos e imprevisíveis."
        },
        {
          "name": "Malandro",
          "type": "Passiva",
          "text": "Recebe Trunfo tanto para mentir quanto para detectar mentiras."
        },
        {
          "name": "Temos um Acordo?",
          "type": "Ativa",
          "text": "Uma vez por cena por alvo, converte uma falha de negociação em contraproposta revelando o preço ou condição real do interlocutor."
        }
      ]
    },
    {
      "key": "ESP",
      "name": "Espiritualista",
      "items": [
        {
          "name": "Canalização Forçada",
          "type": "Ativa",
          "text": "Aplica +1 Progresso em um poder, mas fica Desestabilizado até o início do próximo turno."
        },
        {
          "name": "Manipulação Centrada",
          "type": "Ativa",
          "text": "Sacrifica metade do dano ou efeito de um poder para ganhar Trunfo na rolagem de acerto."
        },
        {
          "name": "Fluxo Espiritual",
          "type": "Passiva",
          "text": "Manifesta truques menores e efeitos sensoriais livremente sem gastar PD."
        }
      ]
    },
    {
      "key": "ESP",
      "name": "Corpóreo",
      "items": [
        {
          "name": "Espírito de Luta",
          "type": "Passiva",
          "text": "Usa Espírito ou Linhagem no lugar de Força ou Destreza em ataques corpo a corpo, convertendo o dano em aspecto Espiritual."
        },
        {
          "name": "Instinto Primal",
          "type": "Passiva",
          "text": "No marco Abalado, ganha uma terceira perícia d6 em poderes; no marco Alucinado, sobe para d10 e ganha +2 no Limiar de Acúmulo."
        },
        {
          "name": "Corpo Impuro",
          "type": "Ativa",
          "text": "Gasta 2 PD e vence um teste de Espírito para encerrar as condições Amaldiçoado, Possuído ou Suprimido."
        }
      ]
    },
    {
      "key": "ESP",
      "name": "Dominador",
      "items": [
        {
          "name": "Pressão Espiritual",
          "type": "Ativa",
          "text": "Intimida seres inferiores ou desestabiliza canalizações inimigas projetando sua aura."
        },
        {
          "name": "Suprimir Presença",
          "type": "Ativa",
          "text": "Oculta sua assinatura energética, ganhando Trunfo em furtividade contra sensores espirituais."
        },
        {
          "name": "Alma Inabalável",
          "type": "Passiva",
          "text": "Recebe +2 de RDM permanente e ignora terrenos difíceis paranormais."
        }
      ]
    },
    {
      "key": "ESP",
      "name": "Anormal",
      "items": [
        {
          "name": "Mente Vazia",
          "type": "Passiva",
          "text": "Ameniza a primeira condição mental sofrida na cena, fazendo-a entrar em estágio mais leve."
        },
        {
          "name": "Máximo Potencial",
          "type": "Ativa",
          "text": "Concentrar Chi por um turno inteiro gera o dobro de Cargas e reduz efeitos de sobrecarga."
        },
        {
          "name": "Talento Nato",
          "type": "Ativa",
          "text": "Analisa e copia o poder de um alvo compatível por 1d4+1 turnos (máximo de dois poderes copiados simultaneamente)."
        }
      ]
    },
    {
      "key": "LIN",
      "name": "Mega-mente",
      "items": [
        {
          "name": "Olhos Policromáticos",
          "type": "",
          "text": "Ganha Trunfo em Percepção e Precisão, e escolhe entre enxergar no escuro, visão infravermelha ou perceber vibrações de seres sem bloqueio de obstáculos."
        },
        {
          "name": "Memória Herdada",
          "type": "",
          "text": "Sabe operar equipamentos e habilidades comuns da própria raça e ganha Trunfo para replicar ou construir itens compatíveis."
        },
        {
          "name": "Pesquisador",
          "type": "",
          "text": "Ganha Trunfo em testes mentais e Observação, e pode memorizar capacidades ou características de um ser ou objeto para facilitar testes futuros."
        }
      ]
    },
    {
      "key": "LIN",
      "name": "Cadeia Alimentar",
      "items": [
        {
          "name": "Topo da Cadeia",
          "type": "",
          "text": "Possui sentidos de predador, dois aprimoramentos para perseguição em perícias físicas, soma o nível de proficiência do atributo físico mais alto ao dano corpo a corpo e ganha Trunfo para danos graves (sangramento, quebra ou desmembramento)."
        },
        {
          "name": "Fome Animal",
          "type": "",
          "text": "Marca um alvo para ganhar Trunfo contra ele e recebe até +2 de aumento em testes físicos (luta ou acrobacia) conforme o marco de sanidade."
        },
        {
          "name": "Um Dia Você é a Caça… e no Outro Também!",
          "type": "",
          "text": "Recebe Trunfo em fuga e esquiva, além de ficar mais dificilmente Desprevenido (ex.: pernas mais desenvolvidas ou pele mais espessa)."
        }
      ]
    },
    {
      "key": "LIN",
      "name": "Inabalável",
      "items": [
        {
          "name": "Rosa com Espinhos",
          "type": "",
          "text": "Recebe Trunfo Extremo para usar uma defesa ou arma natural (como veneno, espinhos, etc…), mas perder essa parte afeta gravemente sua saúde."
        },
        {
          "name": "Adapte-se ou Morra",
          "type": "",
          "text": "Com exposição contínua, adapta-se a condições ou ambientes: Trunfo em resistências parciais e Trunfo Extremo no que já está bem adaptado."
        },
        {
          "name": "Habitat Natural",
          "type": "",
          "text": "Recebe Trunfo em furtividade, movimento e emboscada em biomas semelhantes ao seu; com Habitat Favorito, ganha +1 em perícias físicas nesse ambiente."
        }
      ]
    },
    {
      "key": "LIN",
      "name": "Herança",
      "items": [
        {
          "name": "Em Suas Veias",
          "type": "",
          "text": "Usa Linhagem no lugar do atributo normal em combate e soma bônus de dano conforme a característica ou equipamento da espécie."
        },
        {
          "name": "Jeitinho",
          "type": "",
          "text": "Recebe Trunfo para modificar equipamentos e pode reduzir ou contornar certos requisitos de uso."
        },
        {
          "name": "Metalinguístico",
          "type": "",
          "text": "Recebe Trunfo em Ciências, Observação, Ocultismo ou Sobrevivência e pode manipular ou hackear instrumentos pela mecânica ou programação."
        }
      ]
    },
    {
      "key": "SORTE",
      "name": "Roda da Fortuna",
      "items": [
        {
          "name": "JACKPOT!",
          "type": "Passiva",
          "text": "Dados iguais no mesmo teste concedem +1 Progresso no maior dado; três números 7 dobram o resultado final."
        },
        {
          "name": "Cara ou Coroa?",
          "type": "Ativa",
          "text": "Lança uma moeda real; acerto concede +1 Progresso em um dado escolhido, erro aplica −1 Regresso no maior dado."
        },
        {
          "name": "Golpe de Sorte",
          "type": "Ativa",
          "text": "Dobra os dados rolados ocultamente e escolhe quais manter sem ver os valores."
        }
      ]
    },
    {
      "key": "SORTE",
      "name": "Mão de Vaca",
      "items": [
        {
          "name": "Deixo pra Próxima",
          "type": "Ativa",
          "text": "Uma vez por cena, troca um dado rolado pelo seu Número da Sorte guardado e armazena o valor substituído (não guarda 1 ou 20)."
        },
        {
          "name": "Auto Sabotagem",
          "type": "Ativa",
          "text": "Impõe Revés proposital em um teste para ganhar Trunfo garantido no próximo teste do mesmo tipo."
        },
        {
          "name": "Guardar para Mais Tarde",
          "type": "Passiva",
          "text": "Rebaixa um Sucesso Brilhante para comum para converter um futuro sucesso comum do mesmo tipo em Sucesso Brilhante."
        }
      ]
    },
    {
      "key": "SORTE",
      "name": "É Agora",
      "items": [
        {
          "name": "Tudo ou Nada",
          "type": "Ativa",
          "text": "Uma vez por cena, declara antes de rolar: qualquer sucesso vira Sucesso Brilhante e qualquer falha vira Desastre."
        },
        {
          "name": "Por Pouco",
          "type": "Passiva",
          "text": "Falhas por até 2 pontos tornam-se Sucesso Parcial; uma vez por cena, reduz um dano recebido pela metade."
        },
        {
          "name": "Nem Fudendo",
          "type": "Ativa",
          "text": "Gasta 1 PD para rerrolar imediatamente qualquer dado seu."
        }
      ]
    },
    {
      "key": "SORTE",
      "name": "Pé Frio",
      "items": [
        {
          "name": "Azarão",
          "type": "Passiva",
          "text": "Recebe Trunfo após duas falhas seguidas na cena, evoluindo para Trunfo Extremo a partir da terceira falha seguida até obter um sucesso."
        },
        {
          "name": "Palhaço",
          "type": "Passiva",
          "text": "Após três falhas seguidas na cena, inimigos o ignoram como ameaça até você acertar algo."
        },
        {
          "name": "Deixa Comigo!",
          "type": "Passiva",
          "text": "Obter Sucesso Brilhante concede +1 Progresso aos aliados que assistem; obter Desastre aplica −1 Regresso a eles."
        }
      ]
    }
  ]
};
if(typeof module!=='undefined')module.exports=NovoCatalog;
