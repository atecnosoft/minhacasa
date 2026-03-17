// ============================================
// PÁGINA DE DETALHES DO PRODUTO
// ============================================

// Estado global do produto
let currentProduct = null;
let productImages = [];
let productColors = [];
let productSizes = [];
let productReviews = [];
let selectedColor = null;
let selectedSize = null;
let currentSizeSystem = 'eu';

// Obter ID do produto da URL
function getProductIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('id');
}

// Carregar produto
async function loadProduct() {
    const productId = getProductIdFromUrl();

    if (!productId) {
        showError('Produto não especificado');
        return;
    }

    try {
        // Carregar dados do produto com vendedor e categoria
        const { data: produto, error } = await window.sb
            .from('produtos')
            .select(`
                *,
                vendedores (id, nome, slug, logo_url),
                categorias (id, nome, slug)
            `)
            .eq('id', productId)
            .eq('ativo', true)
            .single();

        if (error || !produto) {
            showError('Produto não encontrado');
            return;
        }

        currentProduct = produto;

        // Carregar dados relacionados em paralelo
        await Promise.all([
            loadProductImages(productId),
            loadProductColors(productId),
            loadProductSizes(productId),
            loadProductReviews(productId)
        ]);

        // Renderizar tudo
        renderProduct();
        renderImages();
        renderColors();
        renderSizes();
        renderReviews();
        setupEventListeners();

    } catch (error) {
        console.error('Erro ao carregar produto:', error);
        showError('Erro ao carregar produto');
    }
}

// Carregar imagens do produto
async function loadProductImages(productId) {
    const { data, error } = await window.sb
        .from('produto_imagens')
        .select('*')
        .eq('produto_id', productId)
        .order('ordem', { ascending: true });

    if (!error && data) {
        productImages = data;
    }
}

// Carregar cores do produto
async function loadProductColors(productId) {
    const { data, error } = await window.sb
        .from('produto_cores')
        .select('*')
        .eq('produto_id', productId)
        .eq('ativo', true);

    if (!error && data) {
        productColors = data;
    }
}

// Carregar tamanhos do produto
async function loadProductSizes(productId) {
    const { data, error } = await window.sb
        .from('produto_tamanhos')
        .select('*')
        .eq('produto_id', productId)
        .eq('ativo', true);

    if (!error && data) {
        productSizes = data;
    }
}

// Carregar avaliações do produto
async function loadProductReviews(productId) {
    const { data, error } = await window.sb
        .from('avaliacoes')
        .select('*')
        .eq('produto_id', productId)
        .order('created_at', { ascending: false })
        .limit(10);

    if (!error && data) {
        productReviews = data;
    }
}

// Renderizar informações do produto
function renderProduct() {
    // Título da página
    document.title = `${currentProduct.nome} - RAPIDEX`;

    // Breadcrumb
    const categoriaNome = currentProduct.categorias?.nome || 'Produtos';
    document.getElementById('breadcrumb-categoria').textContent = categoriaNome;
    document.getElementById('breadcrumb-produto').textContent = currentProduct.nome;

    // Vendedor/Marca
    const brandSection = document.getElementById('productBrand');
    if (currentProduct.vendedores) {
        document.getElementById('brandLogo').src = currentProduct.vendedores.logo_url || 'assets/icon.gif';
        document.getElementById('brandName').textContent = currentProduct.vendedores.nome;
        brandSection.style.display = 'flex';
    } else if (currentProduct.marca) {
        document.getElementById('brandLogo').style.display = 'none';
        document.getElementById('brandName').textContent = currentProduct.marca;
        brandSection.style.display = 'flex';
    } else {
        brandSection.style.display = 'none';
    }

    // Nome do produto
    document.getElementById('productTitle').textContent = currentProduct.nome;

    // Badge de Tipo
    const tipo = (currentProduct.tipo === 'servico' || currentProduct.tipo === 'serviço' || currentProduct.tipo_produto === 'servico' || currentProduct.tipo_produto === 'serviço')
        ? 'Serviço' : 'Produto';
    const tipoClass = tipo === 'Serviço' ? 'badge-servico' : 'badge-produto';

    // Remover badge anterior se existir
    const existingBadge = document.querySelector('.product-info .product-badge');
    if (existingBadge) existingBadge.remove();

    const badge = document.createElement('span');
    badge.className = `product-badge ${tipoClass}`;
    badge.style.position = 'static';
    badge.style.display = 'inline-block';
    badge.style.marginBottom = '10px';
    badge.textContent = tipo;
    document.getElementById('productTitle').before(badge);

    // Rating
    renderRating(currentProduct.rating_medio || 0, currentProduct.total_avaliacoes || 0);

    // Descrição
    document.getElementById('productDescription').textContent =
        currentProduct.descricao || 'Sem descrição disponível';

    // Preço
    const precoFormatado = parseFloat(currentProduct.preco).toLocaleString('pt-PT', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
    document.querySelector('.product-price .amount').textContent = precoFormatado;

    // Verificar stock para desabilitar botões
    const isOutOfStock = currentProduct.qtd === 0;
    const btnAddCart = document.getElementById('btnAddCart');
    const btnBuy = document.getElementById('btnBuy');

    if (isOutOfStock) {
        if (btnAddCart) {
            btnAddCart.disabled = true;
            btnAddCart.textContent = 'Esgotado';
            btnAddCart.style.opacity = '0.5';
            btnAddCart.style.cursor = 'not-allowed';
        }
        if (btnBuy) {
            btnBuy.disabled = true;
            btnBuy.style.opacity = '0.5';
            btnBuy.style.cursor = 'not-allowed';
        }
    }
}

// Renderizar estrelas de rating
function renderRating(rating, total) {
    const starsContainer = document.querySelector('.product-rating .stars');
    const stars = starsContainer.querySelectorAll('.star');

    stars.forEach((star, index) => {
        if (index < Math.floor(rating)) {
            star.classList.add('filled');
        } else {
            star.classList.remove('filled');
        }
    });

    const countText = total > 1000
        ? `${(total / 1000).toFixed(1)}k+ Avaliações`
        : `${total} Avaliações`;
    document.querySelector('.rating-count').textContent = countText;
}

// Renderizar galeria de imagens
function renderImages() {
    const mainImage = document.getElementById('mainImage');
    const thumbnailGallery = document.getElementById('thumbnailGallery');

    // Usar imagens do produto ou a imagem principal
    let images = productImages.length > 0
        ? productImages.map(img => ({ url: img.url, alt: img.alt_text }))
        : [{ url: currentProduct.imagem_url || 'assets/placeholder.svg', alt: currentProduct.nome }];

    // Imagem principal
    mainImage.src = images[0].url;
    mainImage.alt = images[0].alt || currentProduct.nome;

    // Thumbnails
    thumbnailGallery.innerHTML = '';

    const maxThumbnails = 4;
    const visibleImages = images.slice(0, maxThumbnails);

    visibleImages.forEach((img, index) => {
        const thumb = document.createElement('div');
        thumb.className = `thumbnail ${index === 0 ? 'active' : ''}`;
        thumb.innerHTML = `<img src="${img.url}" alt="${img.alt || ''}">`;
        thumb.onclick = () => selectImage(index, img.url);
        thumbnailGallery.appendChild(thumb);
    });

    // Mostrar "+X more" se houver mais imagens
    if (images.length > maxThumbnails) {
        const moreThumb = document.createElement('div');
        moreThumb.className = 'thumbnail-more';
        moreThumb.textContent = `+ ${images.length - maxThumbnails} more`;
        thumbnailGallery.appendChild(moreThumb);
    }
}

// Selecionar imagem
function selectImage(index, url) {
    document.getElementById('mainImage').src = url;

    document.querySelectorAll('.thumbnail').forEach((thumb, i) => {
        thumb.classList.toggle('active', i === index);
    });
}

// Renderizar cores
function renderColors() {
    const colorsSection = document.getElementById('productColors');
    const colorOptions = document.getElementById('colorOptions');

    if (productColors.length === 0) {
        colorsSection.style.display = 'none';
        return;
    }

    colorsSection.style.display = 'block';
    colorOptions.innerHTML = '';

    productColors.forEach((color, index) => {
        const colorEl = document.createElement('div');
        colorEl.className = `color-option ${index === 0 ? 'active' : ''}`;
        colorEl.dataset.colorId = color.id;
        colorEl.dataset.colorName = color.nome;

        if (color.imagem_url) {
            colorEl.innerHTML = `<img src="${color.imagem_url}" alt="${color.nome}">`;
        } else if (color.codigo_hex) {
            colorEl.classList.add('color-swatch');
            colorEl.innerHTML = `<div class="color-swatch-inner" style="background-color: ${color.codigo_hex}"></div>`;
        }

        colorEl.onclick = () => selectColor(color, colorEl);
        colorOptions.appendChild(colorEl);
    });

    // Selecionar primeira cor
    if (productColors.length > 0) {
        selectedColor = productColors[0];
        document.getElementById('selectedColorName').textContent = selectedColor.nome;
    }
}

// Selecionar cor
function selectColor(color, element) {
    selectedColor = color;
    document.getElementById('selectedColorName').textContent = color.nome;

    document.querySelectorAll('.color-option').forEach(el => el.classList.remove('active'));
    element.classList.add('active');

    // Atualizar imagem principal se a cor tiver imagem
    if (color.imagem_url) {
        document.getElementById('mainImage').src = color.imagem_url;
    }
}

// Renderizar tamanhos
function renderSizes() {
    const sizesSection = document.getElementById('productSizes');
    const sizeOptions = document.getElementById('sizeOptions');

    if (productSizes.length === 0) {
        sizesSection.style.display = 'none';
        return;
    }

    sizesSection.style.display = 'block';
    updateSizeDisplay();
}

// Atualizar exibição de tamanhos baseado no sistema selecionado
function updateSizeDisplay() {
    const sizeOptions = document.getElementById('sizeOptions');
    sizeOptions.innerHTML = '';

    productSizes.forEach((size, index) => {
        let displaySize = '';
        switch (currentSizeSystem) {
            case 'us':
                displaySize = size.tamanho_us || size.tamanho_eu;
                break;
            case 'cm':
                displaySize = size.tamanho_cm || size.tamanho_eu;
                break;
            default:
                displaySize = size.tamanho_eu || '-';
        }

        const sizeEl = document.createElement('button');
        sizeEl.className = 'size-option';
        sizeEl.textContent = displaySize;
        sizeEl.dataset.sizeId = size.id;

        if (size.qtd_disponivel === 0) {
            sizeEl.classList.add('disabled');
            sizeEl.disabled = true;
        }

        if (selectedSize && selectedSize.id === size.id) {
            sizeEl.classList.add('active');
        }

        sizeEl.onclick = () => selectSize(size, sizeEl);
        sizeOptions.appendChild(sizeEl);
    });
}

// Selecionar tamanho
function selectSize(size, element) {
    if (size.qtd_disponivel === 0) return;

    selectedSize = size;

    document.querySelectorAll('.size-option').forEach(el => el.classList.remove('active'));
    element.classList.add('active');
}

// Renderizar avaliações
function renderReviews() {
    const reviewsList = document.getElementById('reviewsList');
    const summaryEl = document.querySelector('.average-rating');

    // Resumo
    const avgRating = currentProduct.rating_medio || 0;
    const totalReviews = currentProduct.total_avaliacoes || 0;

    summaryEl.querySelector('.big-rating').textContent = avgRating.toFixed(1);
    summaryEl.querySelector('.stars').textContent = '★'.repeat(Math.round(avgRating)) + '☆'.repeat(5 - Math.round(avgRating));
    summaryEl.querySelector('.total-reviews').textContent = `${totalReviews} avaliações`;

    // Lista de avaliações
    if (productReviews.length === 0) {
        reviewsList.innerHTML = `
            <div class="reviews-empty">
                <p>Ainda não há avaliações para este produto.</p>
                <p>Seja o primeiro a avaliar!</p>
            </div>
        `;
        return;
    }

    reviewsList.innerHTML = productReviews.map(review => {
        const initial = review.cliente_nome.charAt(0).toUpperCase();
        const date = new Date(review.created_at).toLocaleDateString('pt-PT');
        const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);

        return `
            <div class="review-item">
                <div class="review-header">
                    <div class="reviewer-info">
                        <div class="reviewer-avatar">${initial}</div>
                        <div>
                            <div class="reviewer-name">${review.cliente_nome}</div>
                            <div class="review-date">${date}</div>
                        </div>
                    </div>
                    <div class="review-stars">${stars}</div>
                </div>
                ${review.comentario ? `<p class="review-text">${review.comentario}</p>` : ''}
                ${review.verificado ? '<span class="review-verified">✓ Compra verificada</span>' : ''}
            </div>
        `;
    }).join('');
}

// Atualizar quantidade
function updateQuantity(delta) {
    const input = document.getElementById('quantityInput');
    let value = parseInt(input.value) || 1;
    value = Math.max(1, value + delta);

    // Verificar stock máximo
    const maxStock = currentProduct?.qtd !== undefined && currentProduct?.qtd !== null ? currentProduct.qtd : 999;
    value = Math.min(value, maxStock);

    input.value = value;
}

// Setup de event listeners
function setupEventListeners() {
    // Toggle de sistema de tamanhos
    document.querySelectorAll('.size-system').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.size-system').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentSizeSystem = btn.dataset.system;
            updateSizeDisplay();
        };
    });

    // Botão Adicionar ao Carrinho
    document.getElementById('btnAddCart').onclick = addToCart;

    // Botão Comprar Agora
    document.getElementById('btnBuy').onclick = buyNow;

    // Botão Favoritos
    document.getElementById('btnWishlist').onclick = toggleWishlist;

    // Input de quantidade
    document.getElementById('quantityInput').onchange = function () {
        let value = parseInt(this.value) || 1;
        value = Math.max(1, value);
        const maxStock = currentProduct?.qtd !== undefined && currentProduct?.qtd !== null ? currentProduct.qtd : 999;
        value = Math.min(value, maxStock);
        this.value = value;
    };
}

// Adicionar ao carrinho
function addToCart() {
    if (!currentProduct) return;

    // Validar seleções necessárias
    if (productSizes.length > 0 && !selectedSize) {
        showNotification('Por favor, selecione um tamanho', 'warning');
        return;
    }

    const quantity = parseInt(document.getElementById('quantityInput').value) || 1;

    const cartItem = {
        id: currentProduct.id,
        nome: currentProduct.nome,
        preco: currentProduct.preco,
        imagem_url: currentProduct.imagem_url,
        vendedor_id: currentProduct.vendedor_id || null,
        tipo: currentProduct.tipo || currentProduct.tipo_produto || null,
        qtd: currentProduct.qtd || 999,
        cor: selectedColor?.nome || null,
        tamanho: selectedSize ? (selectedSize.tamanho_eu || selectedSize.tamanho_us) : null
    };

    // Adicionar ao carrinho
    if (typeof window.cart !== 'undefined') {
        for (let i = 0; i < quantity; i++) {
            window.cart.addProduct(cartItem);
        }
    }
}

// Comprar agora
function buyNow() {
    addToCart();
    window.location.href = 'cart.html';
}

// Toggle favoritos
function toggleWishlist() {
    const btn = document.getElementById('btnWishlist');
    btn.classList.toggle('active');

    const isActive = btn.classList.contains('active');
    showNotification(
        isActive ? 'Adicionado aos favoritos' : 'Removido dos favoritos',
        'success'
    );
}

// Mostrar notificação
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = 'cart-notification';

    if (type === 'warning') {
        notification.style.backgroundColor = '#f39c12';
    } else if (type === 'error') {
        notification.style.backgroundColor = '#e74c3c';
    }

    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => notification.remove(), 2500);
}

// Mostrar erro
function showError(message) {
    const container = document.querySelector('.product-container');
    container.innerHTML = `
        <div class="product-error" style="grid-column: 1/-1;">
            <h2>😕 ${message}</h2>
            <p>O produto que procura não está disponível.</p>
            <a href="index.html">← Voltar à página inicial</a>
        </div>
    `;

    // Esconder secção de avaliações
    document.getElementById('reviewsSection').style.display = 'none';
}

// Inicializar quando DOM estiver pronto
document.addEventListener('DOMContentLoaded', function () {
    setTimeout(loadProduct, 100);
});
