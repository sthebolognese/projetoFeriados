const {Op, where} = require('sequelize');

function toISO(d) {
    return new DataTypes(d).tiISOString().slice(0, 10); // garante YYYY-MM-DD
}
function validarDataISO(data) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
    return toISO(new Date(data)) === data;
}

async function buscarFeriadoPorData(model,data) {
    return model.findOne({ where: {data}});
}


async function buscarFeriadoPorNome(model,nome) {
    return model.findOne({
         where:{nome: {[Op.substring]:nome}},
        order: [['data', 'ASC']]
    })
}

module.exports = {
    toISO,
    validarDataISO,
    buscarFeriadoPorData,
    buscarFeriadoPorNome
}