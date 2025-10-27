const express = require('express')
const {Sequelize, DataTypes, Op} = require('sequelize')

const app = express()
app.use(express.json())

//CONEXAO COM BANCO DE DADOS
const sequelize = new Sequelize('escola', 'root', '12345',{
    host: 'localhost',
    dialect: 'mysql',
    logging: false
});

//MODELO(tables)
const Feriado = sequelize.define('feriado',{
    id: {type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true},
    data: {
        type: DataTypes.DATEONLY, 
        allowNull: false, 
        unique: true,
        validate: {is: /^\d{4}-\d{2}-\d{2}$/} //YYYY-MM-DD
    },
    nome:{
        type: DataTypes.STRING(255),
        allowNull: false,
        set(v) {this.setDataValue('nome', String(v || '').trim());}
    }
}, {tableName: 'feriado', timestamps: false})

function toISO(d) {
    return new Date(d).toISOString().slice(0, 10); // garante YYYY-MM-DD
}
function validarDataISO(data) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
    return toISO(new Date(data)) === data;
}

//CRIAÇAO DAS ROTAS 

//criar a rota GET - listar todos os feriados ( select *)
app.get('/feriados', async (req, res)=>{
    const feriados = await Feriado.findAll({order: [['data', 'ASC']]});
    res.json({feriados})
});


//CRIAR UMA ROTA (GET), PARA BUSCAR FERIADO POR NOME

app.get('/feriado/nome/:nome', async (req, res)=>{
    const nome = (req.params.nome || '').trim();
    if(!nome) return res.status(400).json({erro: 'Informe um nome'});
    const feriado = await Feriado.findOne({
        where:{nome: {[Op.substring]:nome}},
        order: [['data', 'ASC']]
    });
    feriado ? res.json(feriado) : res.status(404).json({erro: 'Feriado não encontrado'})
})
//Rota Prox. Feriado (>=Hoje) 
app.get('/feriado/proximo', async (req, res)=>{
    const hoje = toISO(new Date());
    const proximo = await Feriado.findOne({
        where:{data:{[Op.gte]: hoje}},
        order:[['data', 'ASC']]
    });
    if(!proximo) return res.json({mensagem: 'Nenhum feriado futuro'})
    
    const dias = Math.ceil((new Date(proximo.data) - new Date()) / (1000*60*60*24))
    res.json({... proximo.toJSON(), dias});
})

//CRIAR A ROTA POST DE CADASTRAR FERIADO

app.post('/cadastroFeriado', async (req, res) => {
  const { data, nome } = req.body || {};
  if (!data || !nome) return res.status(400).json({ erro: 'Informe data (YYYY-MM-DD) e nome' });

  const iso = toISO(data);
  if (!validarDataISO(iso)) return res.status(400).json({ erro: 'Data inválida. Use YYYY-MM-DD' });

  try {
    const novo = await Feriado.create({ data: iso, nome: String(nome).trim() });
    res.status(201).json(novo);
  } catch (e) {
    if (String(e).includes('ER_DUP_ENTRY')) {
      return res.status(409).json({ erro: 'Já existe feriado nesta data' });
    }
    res.status(500).json({ erro: 'Falha ao cadastrar', detalhe: String(e) });
  }
});

// 5) Atualizar (busca pela data da URL)
app.put('/feriado/:data', async (req, res) => {
  const dataAlvo = toISO(req.params.data);
  if (!validarDataISO(dataAlvo)) {
    return res.status(400).json({ erro: 'Data inválida na URL. Use YYYY-MM-DD' });
  }

  const feriado = await Feriado.findOne({ where: { data: dataAlvo } });
  if (!feriado) return res.status(404).json({ erro: 'Feriado não encontrado para a data informada' });

  const { nome, data } = req.body || {};
  if (nome !== undefined) feriado.nome = String(nome).trim();

  if (data !== undefined) {
    const nova = toISO(data);
    if (!validarDataISO(nova)) return res.status(400).json({ erro: 'Nova data inválida. Use YYYY-MM-DD' });
    // se tentar duplicar data existente, MySQL bloqueará; tratamos o erro abaixo
    feriado.data = nova;
  }

  try {
    await feriado.save();
    res.json(feriado);
  } catch (e) {
    if (String(e).includes('ER_DUP_ENTRY')) {
      return res.status(409).json({ erro: 'Já existe feriado nesta data' });
    }
    res.status(500).json({ erro: 'Falha ao atualizar', detalhe: String(e) });
  }
});

// 6) Deletar (pela data)
app.delete('/feriado/:data', async (req, res) => {
  const dataAlvo = toISO(req.params.data);
  if (!validarDataISO(dataAlvo)) {
    return res.status(400).json({ erro: 'Data inválida. Use YYYY-MM-DD' });
  }

  const feriado = await Feriado.findOne({ where: { data: dataAlvo } });
  if (!feriado) return res.status(404).json({ erro: 'Feriado não encontrado para a data informada' });

  await feriado.destroy();
  res.status(200).json({ removido: feriado });
});
const path = require('path')

app.get("/", (req, res)=>{
    res.sendFile(path.join(__dirname, 'frontend.html'))
})


app.use(express.static(__dirname))

//inicialização
(async()=>{
    try{
        await sequelize.authenticate();
        await sequelize.sync() //criar a tabela se não existir
        app.listen(3000, ()=>console.log("Rodando"))
    }catch(e){
        console.log('Erro ao iniciar', e);
        process.exit(1);
    }
})



//FUNÇAO FETCH JAVASCRIPT