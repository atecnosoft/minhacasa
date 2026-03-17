// Função para buscar e renderizar produtos do Supabase
async function loadProducts() {
    try {
        const productsGrid = document.querySelector('.products-grid');

        if (!productsGrid) {
            console.error('Container de produtos não encontrado');
            return;
        }

        // Mostrar loading
        productsGrid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 40px;">Carregando produtos...</div>';

        // Buscar produtos ativos do Supabase
        const { data, error } = await window.sb
            .from('produtos')
            .select('*')
            .eq('ativo', true)
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Erro ao buscar produtos:', error);
            productsGrid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 40px; color: red;">Erro ao carregar produtos</div>';
            return;
        }

        if (!data || data.length === 0) {
            productsGrid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 40px;">Nenhum produto disponível</div>';
            return;
        }

        // Limpar container
        productsGrid.innerHTML = '';

        // Renderizar cada produto
        data.forEach((produto, index) => {
            const productCard = createProductCard(produto, index);
            productsGrid.appendChild(productCard);
        });

    } catch (error) {
        console.error('Erro ao carregar produtos:', error);
    }
}

// Função para criar um card de produto
function createProductCard(produto, index) {
    const card = document.createElement('div');
    card.className = 'product-card';


    // Formatar preço
    const precoFormatado = parseFloat(produto.preco).toLocaleString('pt-PT', {
        style: 'currency',
        currency: 'AOA',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).replace('AOA', '').trim();

    const tipoLabel = (produto.tipo === 'servico' || produto.tipo === 'serviço' || produto.tipo_produto === 'servico' || produto.tipo_produto === 'serviço')
        ? 'Serviço' : 'Produto';
    const tipoClass = tipoLabel === 'Serviço' ? 'badge-servico' : 'badge-produto';

    card.innerHTML = `
        <div class="product-image">
            <span class="product-badge ${tipoClass}">${tipoLabel}</span>
            <img src="${produto.imagem_url || 'assets/placeholder.svg'}" alt="${produto.nome}" class="product-img">
        </div>
        <h4 class="product-name">${produto.nome}</h4>
        <p class="product-specs">${produto.descricao || 'Especificações do produto'}</p>
        <p class="product-price">${precoFormatado}</p>
        <div class="product-buttons">
            <button class="btn-add ${produto.qtd === 0 ? 'disabled' : ''}" data-product-id="${produto.id}" ${produto.qtd === 0 ? 'disabled style="cursor: not-allowed; opacity: 0.5;"' : 'style="cursor: pointer;"'}>${produto.qtd === 0 ? 'Esgotado' : 'Adicionar'}</button>
            <button class="btn-view" data-product-id="${produto.id}">Ver ${tipoLabel === 'Serviço' ? 'Serviço' : 'Produto'}</button>
        </div>
    `;

    // Adicionar event listeners
    const btnAdd = card.querySelector('.btn-add');
    const btnView = card.querySelector('.btn-view');

    btnAdd.addEventListener('click', function () {
        adicionarAoCarrinho(produto);
    });

    btnView.addEventListener('click', function () {
        verProduto(produto.id);
    });

    return card;
}



function adicionarAoCarrinho(produto) {
    console.log('Adicionando produto ao carrinho:', produto);
    if (typeof window.cart !== 'undefined') {
        window.cart.addProduct({
            ...produto,
            qtd: produto.qtd || 999,
            vendedor_id: produto.vendedor_id || null,
            tipo: produto.tipo || produto.tipo_produto || null
        });
        console.log('Produto adicionado com sucesso!');
    } else {
        console.error('Carrinho não inicializado');
    }
}

// Função para ver detalhes do produto
function verProduto(produtoId) {
    window.location.href = `produto.html?id=${produtoId}`;
}

// Carregar produtos quando o DOM estiver pronto
document.addEventListener('DOMContentLoaded', function () {
    // Aguardar um pouco para garantir que o cart foi carregado
    setTimeout(loadProducts, 100);
});
