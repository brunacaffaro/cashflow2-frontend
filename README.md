# 💰 Cashflow Control + Dashboard – Interface

Este projeto faz parte do MVP da disciplina de Arquitetura de Software e consiste no **componente Front-End** de um sistema de controle e análise de fluxo de caixa em dinheiro para um restaurante.

## 📋 Visão Geral

Interface web (SPA) desenvolvida com **HTML5, CSS3 e JavaScript puro** que fornece uma interface visual completa para gerenciamento de fluxo de caixa. O sistema evolui o MVP anterior, que realizava apenas o registro de lançamentos, para uma solução mais completa de **consulta, análise e visualização dos dados financeiros**.

---

## Índice

1. [Problema que o Sistema Resolve](#-problema-que-o-sistema-resolve)
2. [Arquitetura](#-arquitetura)
3. [Instalação e Execução](#️-instalação-e-execução)
   - [Pré-requisitos](#-pré-requisitos)
   - [Execução via Docker Compose](#-execução-via-docker-compose-recomendado)
4. [Funcionalidades](#-funcionalidades)
   - [Gestão de Transações](#gestão-de-transações)
   - [Filtros e Análises](#filtros-e-análises)
   - [Calendário Mensal](#calendário-mensal)
   - [Tabela de Transações](#tabela-de-transações)
   - [BrasilAPI](#brasilapi-integração-indireta)

---

## 🎯 Problema que o Sistema Resolve

Em restaurantes de pequeno e médio porte, parte do controle financeiro ainda depende do **caixa físico em dinheiro**, que precisa ser conferido diariamente com outros sistemas e registros.

Este frontend fornece:
- Interface intuitiva para registro de lançamentos financeiros
- Filtros por período, tipo e categoria
- Visualização de totais (entrada, saída e saldo)
- Calendário mensal com balanço acumulado
- Marcação visual de finais de semana e feriados
- Edição inline de transações
- Dashboard responsivo para desktop

---

## 🧩 Arquitetura

Esta interface atua como o **Front-End** do sistema e se comunica com:
- **API Back-End**: via REST para todas as operações CRUD e consultas

### Arquitetura

O projeto segue o **Cenário 1.1** do enunciado do MVP:
- A interface atua como componente principal
- O back-end fornece os dados via REST
- A API externa é consumida exclusivamente pelo back-end

<p align="center">
  <img src="img/architecture.png" alt="System Architecture" width="700">
</p>
---

## ⚙️ Instalação e Execução

### ✅ Pré-requisitos

- **Docker Desktop** instalado e em execução
- Navegador moderno (Google Chrome, Firefox, Edge)

---

### 🐳 Execução via Docker Compose (Recomendado)

Este projeto utiliza **docker-compose** para orquestrar os containers do frontend e backend automaticamente.

**Estrutura esperada:**
```
diretorio-pai/
├── cashflow2-frontend/
│   ├── docker-compose.yml
│   ├── Dockerfile
│   ├── index.html
│   ├── scripts.js
│   └── ...
└── cashflow2-backend/
    ├── Dockerfile
    ├── app.py
    ├── requirements.txt
    └── ...
```

**Passos para execução:**

1. **Certifique-se de que ambos os componentes estão no mesmo diretório pai**

2. **Navegue até a pasta do frontend**
```bash
cd cashflow2-frontend
```

3. **Execute o docker-compose**
```bash
docker-compose up --build
```

4. **Acesse no navegador**
```
Frontend: http://localhost:8080
Backend API: http://localhost:5000
```

5. **Para parar a aplicação**
```bash
docker-compose down
```

**Nota**: O docker-compose irá construir e executar automaticamente ambos os containers (frontend e backend) e criar uma rede comum para comunicação entre eles.

---


## 🎨 Funcionalidades

### Gestão de Transações

**Adicionar Nova Transação**
- Formulário inline com todos os campos obrigatórios
- Validação HTML5 nativa (data, valores numéricos)
- Categorias predefinidas (Despesas Gerais, Salários, Vendas, etc)
- Checkbox "Inffel" para marcar status de processamento
- Feedback visual imediato após criação

**Editar Transação (Inline)**
- Clique no ícone ✎ para editar diretamente na tabela
- Todos os campos editáveis mantendo valores originais
- Botões Salvar/Cancelar para confirmar ou descartar alterações
- Preserva formatação e validações durante edição
- Atualiza balanços automaticamente após salvar

**Excluir Transação**
- Botão × em cada linha da tabela
- Confirmação antes de excluir
- Remove e atualiza interface imediatamente

**Toggle de Status**
- Checkbox em cada linha para marcar processamento
- Atualização via PATCH no backend
- Sincronização automática com balanços

### Filtros e Análises

**Filtros Disponíveis**
- **Período**: Data início e data fim
- **Tipo**: Entrada ou Saída
- **Categoria**: Todas as categorias disponíveis

**Filtro Padrão**
- Carrega automaticamente o **mês atual** (primeiro ao último dia)
- Botão "Aplicar" para executar filtros
- Botão "Limpar" para resetar todos os filtros

**Cards de Balanço Filtrado**
- Total de Entradas (verde)
- Total de Saídas (vermelho)
- Saldo (azul)
- Valores atualizam conforme filtros aplicados

**Balanço Global**
- Card separado no topo da página
- Sempre mostra balanço total **sem filtros**
- Tamanho maior e destaque visual
- Atualiza após qualquer operação CRUD

### Calendário Mensal

**Visão Mensal Completa**
- Botão "Ir para a Visão Mensal" para modo calendário
- Grid de 7 colunas (Segunda a Domingo)
- Dias da semana alinhados corretamente
- Finais de semana com fundo cinza

**Informações por Dia**
- **Balanço acumulado**: Running total desde início do ano
- **Entradas do dia**: Valor verde
- **Saídas do dia**: Valor vermelho
- **Feriados**: Badge com nome do feriado (via BrasilAPI)

**Navegação**
- Botões ← e → para mudar de mês
- Título mostrando mês e ano atual
- Botão "Voltar para o Painel" para sair do calendário

**Dados Externos**
- Feriados nacionais consultados via backend (BrasilAPI)
- Marcação visual diferenciada em dias de feriado

### Tabela de Transações

**Exibição**
- Mostra apenas transações dos **últimos 90 dias**
- Ordenadas da mais recente para a mais antiga
- 8 colunas: Nome, Data, Valor, Tipo, Categoria, Observação, Status, Ações

**Formatação**
- Datas em formato brasileiro (DD/MM/YYYY)
- Valores em Real brasileiro (R$ 1.234,56)
- Cores diferentes para Entrada (verde) e Saída (vermelho)
- Checkbox funcional para status

---


### BrasilAPI (Integração Indireta)

O frontend **não consulta diretamente** a BrasilAPI. A integração ocorre via backend:

1. Frontend solicita: `GET /calendar/month?year=2025&month=1`
2. Backend consulta: `https://brasilapi.com.br/api/feriados/v1/2025`
3. Backend processa e retorna dados agregados com feriados
4. Frontend renderiza calendário com badges de feriados

**Fallback**: Se a BrasilAPI estiver indisponível, o calendário exibe normalmente sem marcações de feriado.

---
