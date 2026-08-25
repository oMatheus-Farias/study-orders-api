# Study Orders API

API de estudo em NestJS para fluxo de pedidos com PostgreSQL, Redis, RabbitMQ, MongoDB, outbox, inbox e worker separado.

O objetivo do projeto nao e apenas funcionar localmente. Ele foi montado para demonstrar padroes usados em sistemas reais:

- separacao entre API, publicacao de eventos e processamento assincrono
- consistencia eventual com outbox e inbox
- cache com Redis
- auditoria/logs com MongoDB
- observabilidade basica com healthcheck e status
- pipeline de CI com lint, testes e build

## Sumario

- [Visao geral](#visao-geral)
- [Arquitetura](#arquitetura)
- [Fluxo principal](#fluxo-principal)
- [Rotas disponiveis](#rotas-disponiveis)
- [Como rodar localmente](#como-rodar-localmente)
- [Variaveis de ambiente](#variaveis-de-ambiente)
- [Decisoes tecnicas](#decisoes-tecnicas)
- [Trade-offs](#trade-offs)
- [Equivalencia com AWS](#equivalencia-com-aws)
- [CI/CD](#cicd)
- [Validacao](#validacao)

## Visao geral

Este repositorio contem os seguintes processos:

- API NestJS
- outbox publisher
- worker de processamento
- setup da topologia do RabbitMQ

Eles compartilham o mesmo codigo, mas executam como processos separados para isolar responsabilidade e falhas.

## Arquitetura

```mermaid
flowchart LR
  U[Cliente / Postman / Frontend] --> API[NestJS API]
  API -->|valida e persiste| PG[(PostgreSQL)]
  API -->|grava evento de dominio| OB[(Outbox)]
  API -->|usa cache| R[(Redis)]
  API -->|health/status| HC[Health endpoints]

  OBP[Outbox Publisher] -->|lê eventos pendentes| PG
  OBP -->|publica| MQ[(RabbitMQ)]

  MQ -->|consome order.created| W[Worker]
  W -->|idempotencia| IB[(Inbox)]
  W -->|processa negocio| PG
  W -->|auditoria e logs| MG[(MongoDB)]

  HC --> PG
  HC --> R
  HC --> MG
```

### Componentes

- API: recebe requisições HTTP, valida DTOs e grava pedidos.
- PostgreSQL: fonte de verdade dos dados de negocio.
- Redis: cache para leituras rapidas.
- RabbitMQ: transporte de eventos entre processos.
- Outbox: garante publicacao confiavel do evento gerado pela transacao do pedido.
- Inbox: garante idempotencia no consumo.
- Worker: processa eventos assincronos fora do ciclo da request.
- MongoDB: armazena historico detalhado de eventos para auditoria e logs.

## Fluxo principal

1. O cliente faz `POST /orders`.
2. A API valida a entrada.
3. O pedido e o evento de outbox sao salvos na mesma transacao do PostgreSQL.
4. O outbox publisher busca eventos pendentes.
5. O publisher publica no RabbitMQ.
6. O worker consome `order.created`.
7. O worker grava o evento na inbox para evitar duplicidade.
8. O worker processa o evento.
9. O worker grava historico detalhado no MongoDB com status como `RECEIVED`, `PROCESSED`, `FAILED` e `DUPLICATE`.

## Rotas disponiveis

### Orders

- `POST /orders`
- `GET /orders`
- `GET /orders/:id`
- `PATCH /orders/:id`
- `DELETE /orders/:id`

### Health

- `GET /healthcheck`
- `GET /status`

### Event history

- `GET /event-history`

## Como rodar localmente

### Pre-requisitos

- Node.js 24
- pnpm 11
- Docker e Docker Compose

### 1. Subir os servicos de infraestrutura

```bash
docker compose up -d
```

Isso sobe:

- PostgreSQL em `localhost:5432`
- Redis em `localhost:6379`
- RabbitMQ em `localhost:5672`
- RabbitMQ Management em `localhost:15672`
- MongoDB em `localhost:27017`
- Redis Commander em `localhost:8081`
- Mongo Express em `localhost:8082`

### 2. Configurar o arquivo `.env`

Copie o conteudo de `.env.example` para `.env` e preencha as URLs locais.

### 3. Instalar dependencias

```bash
pnpm install
```

O projeto executa `prisma generate` automaticamente no `postinstall`, no `pretest` e no `prebuild`.

### 4. Provisionar a topologia do RabbitMQ

```bash
pnpm mq:setup
```

Esse comando cria exchanges, filas e policies necessarias para o fluxo de eventos.

### 5. Subir o ambiente de desenvolvimento

```bash
pnpm start:dev
```

Esse comando:

- provisiona a topologia do RabbitMQ
- inicia a API
- inicia o outbox publisher
- inicia o worker

Se quiser rodar apenas a API:

```bash
pnpm start:api:dev
```

### 6. Validar o projeto

```bash
pnpm lint:ci
pnpm test
pnpm build
pnpm typecheck
```

## Variaveis de ambiente

Principais variaveis usadas pelo projeto:

- `PORT`
- `HOST`
- `DATABASE_URL`
- `REDIS_URL`
- `MONGODB_URL`
- `MONGODB_DB`
- `RABBITMQ_URL`
- `RABBITMQ_MANAGEMENT_URL`
- `RABBITMQ_QUEUE`
- `RABBITMQ_ROUTING_KEY`
- `RABBITMQ_DLQ_ROUTING_KEY`
- `OUTBOX_PUBLISHER_INTERVAL_MS`
- `OUTBOX_PUBLISHER_BATCH_SIZE`
- `OUTBOX_MAX_ATTEMPTS`
- `OUTBOX_PROCESSING_TIMEOUT_MS`

Os valores padrao ficam no codigo quando a variavel nao e informada.

## Decisoes tecnicas

### 1. PostgreSQL como fonte de verdade

O PostgreSQL concentra os dados transacionais do pedido. Ele e o banco que garante consistencia para o fluxo principal.

### 2. Outbox para publicacao confiavel

O evento de dominio e salvo junto com o pedido na mesma transacao. Isso evita o problema classico de "salvei o pedido, mas falhei ao publicar o evento".

### 3. Inbox para idempotencia

Consumidores podem receber mensagens duplicadas. A inbox impede que o mesmo evento seja processado mais de uma vez.

### 4. Worker separado

O processamento assincrono fica fora da API para evitar acoplamento com latencia de rede, fila ou processamento pesado.

### 5. MongoDB para auditoria e historico

O MongoDB armazena o historico detalhado dos eventos processados. Ele nao substitui o PostgreSQL; ele complementa o sistema com um modelo mais flexivel para logs e auditoria.

### 6. Healthcheck e status

O projeto expoe um endpoint simples para liveness e um endpoint mais completo para verificar dependencias. Isso ajuda em debug local, monitoramento e deploy.

### 7. Prisma Client gerado explicitamente

O Prisma Client e gerado pelo proprio ciclo do projeto com `prisma generate`. Isso evita dependencia de artefato ausente em testes ou no CI.

### 8. Topologia do RabbitMQ provisionada explicitamente

As filas, exchanges e policies sao criadas por um comando dedicado. Isso reduz divergencia entre ambiente local, CI e runtime.

### 9. `pnpm start:dev` como orquestrador local

O ambiente local sobe com um unico comando para reduzir friccao e evitar passos manuais dispersos.

## Trade-offs

### Ganhos

- mais resiliencia no envio e consumo de eventos
- auditabilidade melhor com historico detalhado
- isolamento de responsabilidades entre API, publisher e worker
- testes mais proximos de um ambiente real

### Custos

- mais componentes para subir e monitorar
- mais complexidade operacional
- consistencia eventual entre PostgreSQL e MongoDB
- necessidade de topologia RabbitMQ bem definida

### Quando esse desenho faz sentido

Esse desenho faz sentido quando:

- existe processamento assincrono relevante
- ha necessidade de auditoria ou rastreabilidade
- o sistema pode aceitar consistencia eventual em partes do fluxo
- a equipe quer desacoplar escrita de negocio de eventos e tarefas pesadas

## Equivalencia com AWS

Este projeto foi pensado para ser didatico localmente, mas a arquitetura conversa bem com AWS.

| Componente local     | Equivalencia AWS                                           | Observacao                                                                   |
| -------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------- |
| API NestJS           | ECS Fargate, EKS ou EC2                                    | A API pode ser empacotada em container                                       |
| Worker               | ECS Fargate, EKS ou EC2                                    | Mesmo artefato da API, mas processo separado                                 |
| Outbox publisher     | ECS Fargate, EKS ou EC2                                    | Pode rodar como tarefa continua ou agendada                                  |
| PostgreSQL           | RDS PostgreSQL                                             | Banco transacional principal                                                 |
| Redis                | ElastiCache Redis                                          | Cache e suporte a leitura rapida                                             |
| RabbitMQ             | Amazon MQ for RabbitMQ                                     | Melhor equivalencia gerenciada para o broker                                 |
| MongoDB              | MongoDB Atlas na AWS ou Amazon DocumentDB                  | Para compatibilidade real com MongoDB, Atlas tende a ser a escolha mais fiel |
| Logs/observabilidade | CloudWatch Logs e CloudWatch Alarms                        | Pode complementar o historico salvo no Mongo                                 |
| Segredos             | Secrets Manager ou SSM Parameter Store                     | Para credenciais e URLs                                                      |
| Healthcheck          | ALB health check, ECS health check ou probes do Kubernetes | Mapeia o `/healthcheck` e `/status`                                          |

### Leitura de arquitetura para entrevista

- O PostgreSQL fica como sistema transacional.
- O RabbitMQ desacopla a entrega do evento.
- O worker processa fora da request.
- O MongoDB guarda auditoria detalhada.
- O Redis melhora desempenho em leituras repetidas.
- O healthcheck protege deploy e observabilidade.

## CI/CD

O repositório usa GitHub Actions com tres etapas:

- lint
- test
- build

O pipeline instala `pnpm`, roda `pnpm install --frozen-lockfile` e executa cada etapa separadamente.

Arquivos principais:

- [`.github/workflows/ci.yml`](./.github/workflows/ci.yml)

## Validacao

Antes de considerar a etapa finalizada, estes comandos devem passar:

```bash
pnpm lint:ci
pnpm test
pnpm build
pnpm typecheck
```

## Observacoes finais

Este projeto e de estudo, mas a estrutura foi desenhada com padrao profissional:

- bootstrap explicito
- separacao de responsabilidades
- dependencia clara entre os componentes
- configuracao reproduzivel
- documentacao alinhada ao comportamento real
