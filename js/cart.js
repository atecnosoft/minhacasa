// ============================================
// GESTÃO DO CARRINHO
// ============================================

// Classe para gerenciar o carrinho
class Cart {
    constructor() {
        this.storageKey = 'rapidex_cart';
        this.items = this.loadFromStorage();
    }

    // Carregar carrinho do localStorage
    loadFromStorage() {
        const stored = localStorage.getItem(this.storageKey);
        return stored ? JSON.parse(stored) : [];
    }

    // Salvar carrinho no localStorage
    saveToStorage() {
        localStorage.setItem(this.storageKey, JSON.stringify(this.items));
    }

    // Adicionar produto ao carrinho
    addProduct(product) {
        // Verifica se o produto já existe
        const existingItem = this.items.find(item => item.id === product.id);
        const maxQtd = product.qtd !== undefined && product.qtd !== null ? product.qtd : 999; // Quantidade máxima disponível

        if (maxQtd === 0) {
            this.showStockAlert(product.nome, 0, `${product.nome} está esgotado.`);
            return;
        }

        if (existingItem) {
            // Se existe, verifica se pode aumentar a quantidade
            if (existingItem.quantity < maxQtd) {
                existingItem.quantity += 1;
                this.saveToStorage();
                this.updateCartUI();
                this.showAddedNotification(product.nome);
            } else {
                // Quantidade máxima atingida
                this.showMaxQuantityWarning(product.nome, maxQtd);
            }
        } else {
            // Se não existe, adiciona novo
            this.items.unshift({
                id: product.id,
                nome: product.nome,
                preco: product.preco,
                imagem_url: product.imagem_url,
                vendedor_id: product.vendedor_id || null,
                tipo: product.tipo || product.tipo_produto || null, // Persistir tipo
                cor: product.cor || null,
                tamanho: product.tamanho || null,
                quantity: 1,
                maxQtd: maxQtd,
                addedAt: new Date().getTime()
            });
            this.saveToStorage();
            this.updateCartUI();
            this.showAddedNotification(product.nome);
        }
    }

    // Remover produto do carrinho
    removeProduct(productId) {
        this.items = this.items.filter(item => item.id !== productId);
        this.saveToStorage();
        this.updateCartUI();
    }

    // Atualizar quantidade
    updateQuantity(productId, quantity) {
        const item = this.items.find(item => item.id === productId);
        if (item) {
            const maxQtd = item.maxQtd !== undefined && item.maxQtd !== null ? item.maxQtd : 999;
            // Validar quantidade: mínimo 1, máximo = maxQtd
            const newQuantity = Math.max(1, Math.min(quantity, maxQtd));
            
            // Se tentou aumentar mas não há stock
            if (quantity > newQuantity && quantity > item.quantity) {
                this.showMaxQuantityWarning(item.nome, maxQtd);
                return;
            }
            
            item.quantity = newQuantity;
            this.saveToStorage();
            this.updateCartUI();
        }
    }

    // Obter os 3 últimos produtos adicionados
    getLastProducts(limit = 3) {
        return this.items.slice(0, limit);
    }

    // Obter quantidade total de itens (soma de quantidades)
    getTotalItems() {
        return this.items.reduce((total, item) => total + (item.quantity || 1), 0);
    }

    // Obter contagem de produtos únicos (diferentes)
    getUniqueProductCount() {
        return this.items.length;
    }

    // Obter preço total (tudo)
    getTotalPrice() {
        return this.items.reduce((total, item) => {
            return total + (parseFloat(item.preco) * (item.quantity || 1));
        }, 0);
    }

    // Obter total apenas de produtos físicos
    getProductsTotalPrice() {
        return this.items.reduce((total, item) => {
            const isService = (item.tipo === 'servico' || item.tipo === 'serviço' || item.tipo_produto === 'servico' || item.tipo_produto === 'serviço');
            if (isService) return total;
            return total + (parseFloat(item.preco) * (item.quantity || 1));
        }, 0);
    }

    // Obter total apenas de serviços
    getServicesTotalPrice() {
        return this.items.reduce((total, item) => {
            const isService = (item.tipo === 'servico' || item.tipo === 'serviço' || item.tipo_produto === 'servico' || item.tipo_produto === 'serviço');
            if (!isService) return total;
            return total + (parseFloat(item.preco) * (item.quantity || 1));
        }, 0);
    }

    // Atualizar UI do carrinho
    updateCartUI() {
        this.renderCartModal();
        this.updateCartBadge();
    }

    // Atualizar badge do carrinho
    updateCartBadge() {
        const badge = document.querySelector('.cart-badge');
        if (badge) {
            const uniqueProducts = this.getUniqueProductCount();
            badge.textContent = uniqueProducts;

            // Animar o badge
            badge.classList.remove('updated');
            // Trigger reflow para reiniciar animação
            void badge.offsetWidth;
            badge.classList.add('updated');
        }
    }

    // Renderizar modal do carrinho
    renderCartModal() {
        const cartItemsContainer = document.getElementById('cartItems');
        const cartCountEl = document.getElementById('cartCount');
        const lastProducts = this.getLastProducts(3);
        const uniqueCount = this.getUniqueProductCount();

        if (lastProducts.length === 0) {
            cartItemsContainer.innerHTML = `
                <div class="cart-empty">
                    <p>Carrinho vazio</p>
                    <p style="font-size: 12px; color: #ccc;">Adicione produtos para começar</p>
                </div>
            `;
            cartCountEl.textContent = 'Carrinho vazio';
            return;
        }

        cartItemsContainer.innerHTML = lastProducts.map(item => {
            const maxQtd = item.maxQtd !== undefined && item.maxQtd !== null ? item.maxQtd : 999;
            const isMaxQuantity = item.quantity >= maxQtd;
            const isOutOfStock = maxQtd === 0;
            const disabledAttr = isMaxQuantity || isOutOfStock ? 'disabled' : '';
            const styleAttr = (isMaxQuantity || isOutOfStock) ? 'style="opacity: 0.5; cursor: not-allowed;"' : '';
            const onclickAttr = (isMaxQuantity || isOutOfStock) ? 'return false;' : `window.cart.updateQuantity('${item.id}', ${(item.quantity || 1) + 1})`;

            return `
            <div class="cart-item" style="${isOutOfStock ? 'opacity: 0.6;' : ''}">
                <div class="cart-item-left">
                    <div class="cart-item-image">
                        <img src="${item.imagem_url || 'assets/placeholder.svg'}" alt="${item.nome}" style="${isOutOfStock ? 'filter: grayscale(1);' : ''}">
                    </div>
                    <div class="cart-item-info">
                        <div class="cart-item-name">${item.nome}</div>
                        <div class="cart-item-price">${parseFloat(item.preco).toLocaleString('pt-PT', { style: 'currency', currency: 'AOA' })}</div>
                        ${isOutOfStock ? '<div class="cart-item-stock" style="color: #e74c3c; font-weight: 600;">SEM STOCK</div>' : maxQtd !== 999 ? `<div class="cart-item-stock">Disponível: ${maxQtd}</div>` : ''}
                    </div>
                </div>
                <div class="cart-item-quantity-control">
                    <button onclick="window.cart.updateQuantity('${item.id}', ${(item.quantity || 1) - 1})" ${isOutOfStock ? 'disabled' : ''}>−</button>
                    <span>${item.quantity || 1}</span>
                    <button onclick="${onclickAttr}" ${disabledAttr} ${styleAttr}>+</button>
                </div>
            </div>
        `;
        }).join('');

        cartCountEl.textContent = `${uniqueCount} ${uniqueCount === 1 ? 'produto' : 'produtos'} no carrinho`;
    }

    // Mostrar aviso de quantidade máxima
    showMaxQuantityWarning(productName, maxQtd) {
        const notification = document.createElement('div');
        notification.className = 'cart-notification';
        notification.style.backgroundColor = '#e74c3c';
        notification.textContent = `Quantidade máxima de ${productName}: ${maxQtd}`;
        document.body.appendChild(notification);

        // Remover após 3 segundos
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    // Mostrar notificação de produto adicionado
    showAddedNotification(productName) {
        // Criar notificação temporária
        const notification = document.createElement('div');
        notification.className = 'cart-notification';
        notification.textContent = `✓ ${productName} adicionado ao carrinho`;
        document.body.appendChild(notification);

        // Remover após 2 segundos
        setTimeout(() => {
            notification.remove();
        }, 2000);
    }

    // Limpar carrinho
    clearCart() {
        this.items = [];
        this.saveToStorage();
        this.updateCartUI();
    }
}

// Instância global do carrinho
window.cart = new Cart();

// ============================================
// FUNÇÕES DO MODAL
// ============================================

function openCartModal() {
    const modal = document.getElementById('cartModal');
    const overlay = document.getElementById('cartOverlay');

    modal.classList.add('active');
    if (overlay) {
        overlay.classList.add('active');
    }
    window.cart.updateCartUI();
}

function closeCartModal() {
    const modal = document.getElementById('cartModal');
    const overlay = document.getElementById('cartOverlay');

    modal.classList.remove('active');
    if (overlay) {
        overlay.classList.remove('active');
    }
}

// ============================================
// EVENT LISTENERS
// ============================================

document.addEventListener('DOMContentLoaded', function () {
    // Clique no ícone do carrinho
    const cartIcon = document.querySelector('.cart-icon');
    if (cartIcon) {
        cartIcon.addEventListener('click', function (e) {
            e.preventDefault();
            openCartModal();
        });
    }

    // Inicializa o carrinho
    window.cart.updateCartUI();

    // Fechar modal ao clicar no overlay
    const overlay = document.getElementById('cartOverlay');
    if (overlay) {
        overlay.addEventListener('click', closeCartModal);
    }
});

// Fechar modal ao pressionar ESC
document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
        closeCartModal();
    }
});

// ============================================
// ESTILOS DE NOTIFICAÇÃO
// ============================================

const notificationStyles = document.createElement('style');
notificationStyles.textContent = `
    .cart-notification {
        position: fixed;
        bottom: 20px;
        right: 20px;
        background-color: #400c61;
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 600;
        animation: slideUp 0.3s ease;
        z-index: 2000;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    }

    @keyframes slideUp {
        from {
            opacity: 0;
            transform: translateY(20px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }
`;
document.head.appendChild(notificationStyles);

// ============================================
// MONITORAMENTO EM TEMPO REAL
// ============================================

// Monitorar mudanças nos produtos em tempo real
function setupRealtimeProductMonitoring() {
    if (!window.sb) {
        console.warn('Supabase não está configurado');
        return;
    }

    // Obter IDs de todos os produtos no carrinho
    const productIds = window.cart.items.map(item => item.id);
    
    if (productIds.length === 0) return;

    // Subscribe a mudanças na tabela de produtos
    const subscription = window.sb
        .channel('produtos-changes')
        .on(
            'postgres_changes',
            {
                event: 'UPDATE',
                schema: 'public',
                table: 'produtos',
                filter: `id=in.(${productIds.join(',')})`
            },
            (payload) => {
                handleProductUpdate(payload.new);
            }
        )
        .subscribe();

    // Guardar subscription para limpeza posterior
    window.cartRealtimeSubscription = subscription;
}

// Lidar com atualização de produtos
function handleProductUpdate(updatedProduct) {
    // Encontrar o item no carrinho
    const cartItem = window.cart.items.find(item => item.id === updatedProduct.id);
    
    if (!cartItem) return;

    const newQtd = updatedProduct.qtd !== undefined && updatedProduct.qtd !== null ? updatedProduct.qtd : 999;
    const productName = cartItem.nome;

    // Se produto ficar sem stock, remover do carrinho
    if (newQtd === 0) {
        window.cart.removeProduct(updatedProduct.id);
        window.cart.showStockAlert(
            productName,
            0,
            `${productName} foi removido do carrinho (sem stock)`
        );
        return;
    }

    // Atualizar quantidade máxima
    cartItem.maxQtd = newQtd;

    // Se a quantidade no carrinho excede a nova disponibilidade, reduzir
    if (cartItem.quantity > newQtd) {
        cartItem.quantity = newQtd;
        window.cart.saveToStorage();
        
        // Avisar utilizador
        window.cart.showStockAlert(
            productName,
            newQtd,
            `Stock reduzido! ${productName} ajustado para ${newQtd} ${newQtd === 1 ? 'unidade' : 'unidades'}.`
        );
    }

    // Atualizar UI
    window.cart.updateCartUI();
}

// Adicionar método para mostrar alertas de stock
Cart.prototype.showStockAlert = function(productName, quantity, message) {
    const notification = document.createElement('div');
    notification.className = 'cart-notification';
    notification.style.backgroundColor = quantity === 0 ? '#e74c3c' : '#f39c12';
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.remove();
    }, 4000);
};

// Limpar subscription quando fechar modal
const originalCloseCartModal = closeCartModal;
window.closeCartModal = function() {
    if (window.cartRealtimeSubscription) {
        window.sb.removeChannel(window.cartRealtimeSubscription);
    }
    originalCloseCartModal();
};

// Setup realtime when cart is opened
document.addEventListener('DOMContentLoaded', function() {
    const originalOpenCartModal = openCartModal;
    window.openCartModal = function() {
        originalOpenCartModal();
        setupRealtimeProductMonitoring();
    };

    // Verificar stock quando página carrega
    window.addEventListener('load', function() {
        checkCartStockValidity();
    });
});

// Função para verificar se ainda tem stock
async function checkCartStockValidity() {
    if (!window.sb || window.cart.items.length === 0) return;

    const productIds = window.cart.items.map(item => item.id);
    
    try {
        const { data, error } = await window.sb
            .from('produtos')
            .select('id, qtd, nome')
            .in('id', productIds);

        if (error) throw error;

        // Guardar IDs de produtos sem stock para remover depois
        const productsToRemove = [];

        data.forEach(produto => {
            const cartItem = window.cart.items.find(item => item.id === produto.id);
            if (cartItem) {
                // Se produto sem stock, marcar para remover
                if (produto.qtd === 0) {
                    productsToRemove.push(produto.id);
                    window.cart.showStockAlert(
                        produto.nome,
                        0,
                        `${produto.nome} foi removido do carrinho (sem stock)`
                    );
                    return;
                }

                // Se quantidade excede disponibilidade, ajustar
                if (cartItem.quantity > produto.qtd) {
                    cartItem.quantity = produto.qtd;
                    window.cart.showStockAlert(
                        produto.nome,
                        produto.qtd,
                        `Stock atualizado! ${produto.nome} ajustado para ${produto.qtd} ${produto.qtd === 1 ? 'unidade' : 'unidades'}`
                    );
                }
                cartItem.maxQtd = produto.qtd;
            }
        });

        // Remover produtos sem stock
        productsToRemove.forEach(productId => {
            window.cart.removeProduct(productId);
        });

        window.cart.saveToStorage();
        window.cart.updateCartUI();
    } catch (error) {
        console.error('Erro ao verificar stock:', error);
    }
}
