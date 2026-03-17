// ============================================
// AUTENTICAÇÃO
// ============================================

// Mostrar tab (login/register)
function showTab(tab) {
    // Atualizar tabs
    document.querySelectorAll('.auth-tab').forEach(t => {
        t.classList.toggle('active', t.dataset.tab === tab);
    });

    // Atualizar formulários
    document.getElementById('loginForm').classList.toggle('active', tab === 'login');
    document.getElementById('registerForm').classList.toggle('active', tab === 'register');

    // Limpar mensagens
    hideMessage();
}

// Toggle visibilidade da password
function togglePassword(inputId) {
    const input = document.getElementById(inputId);
    const btn = input.parentElement.querySelector('.toggle-password');
    const eyeOpen = btn.querySelector('.eye-open');
    const eyeClosed = btn.querySelector('.eye-closed');

    if (input.type === 'password') {
        input.type = 'text';
        eyeOpen.style.display = 'none';
        eyeClosed.style.display = 'block';
    } else {
        input.type = 'password';
        eyeOpen.style.display = 'block';
        eyeClosed.style.display = 'none';
    }
}

// Mostrar mensagem
function showMessage(text, type = 'info') {
    const msgEl = document.getElementById('authMessage');
    msgEl.textContent = text;
    msgEl.className = `auth-message ${type}`;
}

// Esconder mensagem
function hideMessage() {
    const msgEl = document.getElementById('authMessage');
    msgEl.className = 'auth-message';
    msgEl.textContent = '';
}

// Definir estado de loading no botão
function setLoading(button, loading) {
    button.classList.toggle('loading', loading);
    button.disabled = loading;
}

// ============================================
// LOGIN
// ============================================

document.getElementById('loginForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const submitBtn = this.querySelector('.btn-submit');

    if (!email || !password) {
        showMessage('Por favor, preenche todos os campos', 'error');
        return;
    }

    setLoading(submitBtn, true);
    hideMessage();

    try {
        const { data, error } = await window.sb.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) {
            throw error;
        }

        showMessage('Login realizado com sucesso!', 'success');
        
        // Guardar sessão e redirecionar
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1000);

    } catch (error) {
        console.error('Erro no login:', error);
        
        let errorMsg = 'Erro ao fazer login. Tenta novamente.';
        if (error.message.includes('Invalid login')) {
            errorMsg = 'Email ou palavra-passe incorretos';
        } else if (error.message.includes('Email not confirmed')) {
            errorMsg = 'Por favor, confirma o teu email antes de entrar';
        }
        
        showMessage(errorMsg, 'error');
    } finally {
        setLoading(submitBtn, false);
    }
});

// ============================================
// REGISTO
// ============================================

// Selector de tipo de conta
document.querySelectorAll('.account-type').forEach(type => {
    type.addEventListener('click', function() {
        document.querySelectorAll('.account-type').forEach(t => t.classList.remove('active'));
        this.classList.add('active');
    });
});

document.getElementById('registerForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const name = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const phone = document.getElementById('registerPhone').value.trim();
    const password = document.getElementById('registerPassword').value;
    const accountType = document.querySelector('input[name="accountType"]:checked').value;
    const acceptTerms = document.getElementById('acceptTerms').checked;
    const submitBtn = this.querySelector('.btn-submit');

    // Validações
    if (!name || !email || !password) {
        showMessage('Por favor, preenche todos os campos obrigatórios', 'error');
        return;
    }

    if (!acceptTerms) {
        showMessage('Tens de aceitar os termos de uso', 'error');
        return;
    }

    if (password.length < 6) {
        showMessage('A palavra-passe deve ter pelo menos 6 caracteres', 'error');
        return;
    }

    setLoading(submitBtn, true);
    hideMessage();

    try {
        // 1. Criar utilizador no Supabase Auth
        const { data: authData, error: authError } = await window.sb.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    nome: name,
                    tipo: accountType,
                    telefone: phone
                }
            }
        });

        if (authError) {
            throw authError;
        }

        // 2. Criar perfil na tabela perfis
        if (authData.user) {
            const { error: profileError } = await window.sb
                .from('perfis')
                .insert({
                    id: authData.user.id,
                    tipo: accountType,
                    nome: name,
                    telefone: phone || null
                });

            if (profileError) {
                console.error('Erro ao criar perfil:', profileError);
            }

            // 3. Se for vendedor, criar entrada na tabela vendedores
            if (accountType === 'vendedor') {
                const slug = name.toLowerCase()
                    .replace(/\s+/g, '-')
                    .replace(/[^a-z0-9-]/g, '')
                    .substring(0, 50);

                const { error: vendorError } = await window.sb
                    .from('vendedores')
                    .insert({
                        nome: name,
                        slug: slug + '-' + Date.now().toString(36),
                        contacto_telefone: phone || null,
                        descricao: `Vendedor na plataforma RAPIDEX`
                    });

                if (vendorError) {
                    console.error('Erro ao criar vendedor:', vendorError);
                }
            }
        }

        showMessage('Conta criada com sucesso! Verifica o teu email para confirmar.', 'success');

        // Limpar formulário
        this.reset();
        document.querySelectorAll('.account-type').forEach(t => t.classList.remove('active'));
        document.querySelector('.account-type[data-type="cliente"]').classList.add('active');

    } catch (error) {
        console.error('Erro no registo:', error);
        
        let errorMsg = 'Erro ao criar conta. Tenta novamente.';
        if (error.message.includes('already registered')) {
            errorMsg = 'Este email já está registado';
        } else if (error.message.includes('invalid email')) {
            errorMsg = 'Email inválido';
        }
        
        showMessage(errorMsg, 'error');
    } finally {
        setLoading(submitBtn, false);
    }
});

// ============================================
// CONTINUAR COMO VISITANTE
// ============================================

function continueAsGuest() {
    // Marcar como visitante anónimo no localStorage
    localStorage.setItem('rapidex_guest', 'true');
    
    showMessage('A entrar como visitante...', 'info');
    
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 500);
}

// ============================================
// VERIFICAR SE JÁ ESTÁ LOGADO
// ============================================

async function checkAuth() {
    try {
        const { data: { session } } = await window.sb.auth.getSession();
        
        if (session) {
            // Já está logado, redirecionar para home
            window.location.href = 'index.html';
        }
    } catch (error) {
        console.error('Erro ao verificar sessão:', error);
    }
}

// ============================================
// FUNÇÕES UTILITÁRIAS GLOBAIS
// ============================================

// Função para obter utilizador atual (usar noutras páginas)
window.getCurrentUser = async function() {
    try {
        const { data: { user } } = await window.sb.auth.getUser();
        return user;
    } catch {
        return null;
    }
};

// Função para fazer logout
window.logout = async function() {
    try {
        await window.sb.auth.signOut();
        localStorage.removeItem('rapidex_guest');
        window.location.href = 'login.html';
    } catch (error) {
        console.error('Erro ao fazer logout:', error);
    }
};

// Verificar se é visitante
window.isGuest = function() {
    return localStorage.getItem('rapidex_guest') === 'true';
};

// ============================================
// INICIALIZAÇÃO
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    // Verificar se já está logado
    checkAuth();

    // Verificar se veio de algum redirect (ex: confirmação de email)
    const urlParams = new URLSearchParams(window.location.search);
    
    if (urlParams.get('confirmed') === 'true') {
        showMessage('Email confirmado! Já podes fazer login.', 'success');
    }
    
    if (urlParams.get('tab') === 'register') {
        showTab('register');
    }
});
