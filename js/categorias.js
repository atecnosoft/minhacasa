// Função para buscar e renderizar categorias do Supabase
async function loadCategorias() {
    try {
        const categoriesGrid = document.getElementById('categoriesGrid');

        if (!categoriesGrid) {
            console.error('Container de categorias não encontrado');
            return;
        }

        // Mostrar loading
        categoriesGrid.innerHTML = '<div style="text-align: center; padding: 20px;">Carregando categorias...</div>';

        // Buscar categorias ativas do Supabase (apenas de first-level, onde categoria_pai_id é null)
        const { data, error } = await window.sb
            .from('categorias')
            .select('*')
            .eq('ativo', true)
            .is('categoria_pai_id', null)  // Apenas categorias pai (sem categoria_pai_id)
            .order('nome', { ascending: true });

        if (error) {
            console.error('Erro ao buscar categorias:', error);
            categoriesGrid.innerHTML = '<div style="text-align: center; padding: 20px; color: red;">Erro ao carregar categorias</div>';
            return;
        }

        if (!data || data.length === 0) {
            categoriesGrid.innerHTML = '<div style="text-align: center; padding: 20px;">Nenhuma categoria disponível</div>';
            return;
        }

        // Limpar container
        categoriesGrid.innerHTML = '';

        // Renderizar cada categoria
        data.forEach((categoria) => {
            const categoryCard = createCategoryCard(categoria);
            categoriesGrid.appendChild(categoryCard);
        });

        // Inicializar navegação do carrossel
        inicializarCarrosselCategorias();

    } catch (error) {
        console.error('Erro ao carregar categorias:', error);
    }
}

// Função para criar um card de categoria
function createCategoryCard(categoria) {
    const card = document.createElement('div');
    card.className = 'category-card';

    card.innerHTML = `
        ${categoria.icone_url ? `<img src="${categoria.icone_url}" alt="${categoria.nome}" class="category-icon">` : '<div class="category-icon" style="background: #ccc;"></div>'}
        <div class="category-text">
            <h3>${categoria.nome}</h3>
        </div>
    `;

    // Adicionar click listener
    card.addEventListener('click', function () {
        verCategoria(categoria.slug);
    });

    return card;
}

// Função para navegar para a categoria
function verCategoria(slug) {
    window.location.href = `/categories/${slug}`;
}

// Função para inicializar o carrossel de categorias
function inicializarCarrosselCategorias() {
    const scroll = document.getElementById('categoriesScroll');
    const prevBtn = document.getElementById('categoriesPrev');
    const nextBtn = document.getElementById('categoriesNext');

    if (!scroll || !prevBtn || !nextBtn) {
        console.warn('Elementos do carrossel de categorias não encontrados');
        return;
    }

    function atualizarBotoes() {
        const canScrollLeft = scroll.scrollLeft > 0;
        const canScrollRight = scroll.scrollLeft < (scroll.scrollWidth - scroll.clientWidth - 10);
        
        prevBtn.disabled = !canScrollLeft;
        nextBtn.disabled = !canScrollRight;
    }

    const scrollAmount = 300;

    prevBtn.addEventListener('click', () => {
        scroll.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
        setTimeout(atualizarBotoes, 300);
    });

    nextBtn.addEventListener('click', () => {
        scroll.scrollBy({ left: scrollAmount, behavior: 'smooth' });
        setTimeout(atualizarBotoes, 300);
    });

    scroll.addEventListener('scroll', atualizarBotoes);
    atualizarBotoes(); // Verificar estado inicial
}

// Carregar categorias ao abrir a página
document.addEventListener('DOMContentLoaded', loadCategorias);
