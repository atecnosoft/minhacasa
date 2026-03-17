

async function createOrder(clienteId, vendedorId, items, formData, paymentMethod) {
    try {
        // Calcular valores
        const subtotal = items.reduce((acc, item) => acc + (item.preco * item.quantidade), 0);
        const frete = subtotal > 5000 ? 0 : 500;
        const imposto = subtotal * 0.07;
        const totalValue = subtotal + frete + imposto;

        // Inserir pedido
        const { data: pedido, error: pedidoError } = await supabase
            .from('pedidos')
            .insert([{
                cliente_id: clienteId,
                vendedor_id: vendedorId,
                status: 'pendente',
                total_valor: totalValue,
                subtotal: subtotal,
                taxa_entrega: frete,
                imposto: imposto,
                observacoes: formData.observations
            }])
            .select()
            .single();

        if (pedidoError) throw pedidoError;

        // Inserir itens do pedido
        const itensPromises = items.map(item =>
            supabase.from('itens_pedido').insert([{
                pedido_id: pedido.id,
                produto_id: item.produtoId,
                quantidade: item.quantidade,
                preco_unitario: item.preco,
                subtotal: item.preco * item.quantidade
            }])
        );

        await Promise.all(itensPromises);

        // Inserir endereço do cliente
        await supabase.from('cliente_endereco').insert([{
            cliente_id: clienteId,
            nome_completo: formData.fullname,
            email: formData.email,
            telefone: formData.phone,
            nif_bi: formData.document,
            morada: formData.address,
            cidade: formData.city,
            provincia: formData.province,
            observacoes: formData.observations
        }]);

        return {
            success: true,
            pedidoId: pedido.id,
            totalValue: totalValue,
            subtotal: subtotal,
            frete: frete,
            imposto: imposto
        };

    } catch (error) {
        console.error('Erro ao criar pedido:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

// ============================================
// 2. CRIAR REGISTRO DE PAGAMENTO
// ============================================

async function createPaymentRecord(pedidoId, referencia, totalValue) {
    try {
        const { data, error } = await supabase
            .from('pagamentos')
            .insert([{
                pedido_id: pedidoId,
                metodo_pagamento: 'referencia',
                status: 'pendente',
                valor: totalValue,
                referencia_pagamento: referencia,
                entidade: '244922'
            }])
            .select()
            .single();

        if (error) throw error;

        return {
            success: true,
            pagamentoId: data.id
        };

    } catch (error) {
        console.error('Erro ao criar registro de pagamento:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

// ============================================
// 3. CONFIRMAR PAGAMENTO
// ============================================

async function confirmPayment(pedidoId, comprovativo) {
    try {
        // Obter dados do pedido e pagamento
        const { data: pedido, error: pedidoError } = await supabase
            .from('pedidos')
            .select('*')
            .eq('id', pedidoId)
            .single();

        if (pedidoError) throw pedidoError;

        // Atualizar status do pagamento
        const { error: pagError } = await supabase
            .from('pagamentos')
            .update({
                status: 'sucesso',
                data_pagamento: new Date().toISOString(),
                numero_comprovativo: comprovativo
            })
            .eq('pedido_id', pedidoId);

        if (pagError) throw pagError;

        // Atualizar status do pedido
        const { error: pedidoUpdateError } = await supabase
            .from('pedidos')
            .update({
                status: 'pago',
                data_atualizacao: new Date().toISOString()
            })
            .eq('id', pedidoId);

        if (pedidoUpdateError) throw pedidoUpdateError;

        // Atualizar quota do vendedor
        await updateVendorQuota(pedido.vendedor_id, pedido.total_valor, pedidoId);

        // Enviar SMS de confirmação
        // await sendConfirmationSMS(cliente.telefone, pedidoId);

        return {
            success: true,
            message: 'Pagamento confirmado com sucesso'
        };

    } catch (error) {
        console.error('Erro ao confirmar pagamento:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

// ============================================
// 4. ATUALIZAR QUOTA DO VENDEDOR
// ============================================

async function updateVendorQuota(vendedorId, totalValue, pedidoId) {
    try {
        const vendedorComissao = totalValue * 0.98; // 98%
        const plataformaComissao = totalValue * 0.02; // 2%

        // Atualizar ou criar quota do vendedor
        const { data: quota, error: quotaError } = await supabase
            .from('vendedor_quota')
            .upsert([{
                vendedor_id: vendedorId,
                saldo_disponivel: totalValue > 0 ? vendedorComissao : 0,
                total_vendas: totalValue,
                total_comissao_plataforma: plataformaComissao
            }], { onConflict: 'vendedor_id' });

        if (quotaError) throw quotaError;

        // Registar transação
        const { error: transError } = await supabase
            .from('transacoes')
            .insert([{
                vendedor_id: vendedorId,
                tipo: 'venda',
                valor: vendedorComissao,
                pedido_id: pedidoId,
                descricao: `Venda de produto - Pedido #${pedidoId}`
            }]);

        if (transError) throw transError;

        return {
            success: true,
            saldoVendedor: vendedorComissao,
            comissaoPlataforma: plataformaComissao
        };

    } catch (error) {
        console.error('Erro ao atualizar quota do vendedor:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

// ============================================
// 5. OBTER DETALHES DO PEDIDO
// ============================================

async function getOrderDetails(pedidoId) {
    try {
        const { data: pedido, error: pedidoError } = await supabase
            .from('pedidos')
            .select(`
                *,
                itens_pedido (*),
                pagamentos (*),
                cliente_endereco (*)
            `)
            .eq('id', pedidoId)
            .single();

        if (pedidoError) throw pedidoError;

        return {
            success: true,
            pedido: pedido
        };

    } catch (error) {
        console.error('Erro ao obter detalhes do pedido:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

// ============================================
// 6. VERIFICAR STATUS DO PAGAMENTO
// ============================================

async function checkPaymentStatus(referencia) {
    try {
        const { data: pagamento, error } = await supabase
            .from('pagamentos')
            .select('*, pedidos(*)')
            .eq('referencia_pagamento', referencia)
            .single();

        if (error) throw error;

        return {
            success: true,
            status: pagamento.status,
            pedidoId: pagamento.pedido_id,
            valor: pagamento.valor,
            dataPagamento: pagamento.data_pagamento
        };

    } catch (error) {
        console.error('Erro ao verificar status:', error);
        return {
            success: false,
            status: 'nao_encontrado'
        };
    }
}

// ============================================
// 7. OBTER QUOTA DO VENDEDOR
// ============================================

async function getVendorQuota(vendedorId) {
    try {
        const { data: quota, error } = await supabase
            .from('vendedor_quota')
            .select('*')
            .eq('vendedor_id', vendedorId)
            .single();

        if (error) throw error;

        return {
            success: true,
            saldoDisponivel: quota.saldo_disponivel,
            totalVendas: quota.total_vendas,
            comissaoPlataforma: quota.total_comissao_plataforma
        };

    } catch (error) {
        console.error('Erro ao obter quota:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

// ============================================
// 8. LISTAR PEDIDOS DO CLIENTE
// ============================================

async function getClienteOrders(clienteId) {
    try {
        const { data: pedidos, error } = await supabase
            .from('pedidos')
            .select(`
                *,
                pagamentos (*),
                itens_pedido (produto_id)
            `)
            .eq('cliente_id', clienteId)
            .order('data_criacao', { ascending: false });

        if (error) throw error;

        return {
            success: true,
            pedidos: pedidos
        };

    } catch (error) {
        console.error('Erro ao listar pedidos:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

// ============================================
// 9. LISTAR PEDIDOS DO VENDEDOR
// ============================================

async function getVendorOrders(vendedorId) {
    try {
        const { data: pedidos, error } = await supabase
            .from('pedidos')
            .select(`
                *,
                pagamentos (*),
                itens_pedido (*),
                cliente_endereco (*)
            `)
            .eq('vendedor_id', vendedorId)
            .order('data_criacao', { ascending: false });

        if (error) throw error;

        return {
            success: true,
            pedidos: pedidos
        };

    } catch (error) {
        console.error('Erro ao listar pedidos do vendedor:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

// ============================================
// 10. ENVIAR SMS DE CONFIRMAÇÃO (EXEMPLO)
// ============================================

// Esta função seria implementada no backend
// usando Twilio, Amazon SNS ou outro serviço

/*
async function sendConfirmationSMS(phone, pedidoId) {
    try {
        // Fazer chamada à API do backend
        const response = await fetch('/api/send-sms', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                phone: phone,
                message: 'Compra efectuada. Referência do pedido: ' + pedidoId
            })
        });

        const data = await response.json();
        return data;

    } catch (error) {
        console.error('Erro ao enviar SMS:', error);
        return { success: false };
    }
}
*/

// ============================================
// EXEMPLO DE USO NO CHECKOUT
// ============================================

/*
// Quando cliente clica em "Finalizar Pagamento"
async function handleCheckoutSubmit(clienteId, vendedorId, items, formData) {
    
    // 1. Criar pedido
    const orderResult = await createOrder(clienteId, vendedorId, items, formData, 'referencia');
    
    if (!orderResult.success) {
        alert('Erro ao criar pedido: ' + orderResult.error);
        return;
    }
    
    const pedidoId = orderResult.pedidoId;
    
    // 2. Gerar referência
    const referencia = generateRandomReference(); // 6 dígitos
    
    // 3. Criar registro de pagamento
    const paymentResult = await createPaymentRecord(pedidoId, referencia, orderResult.totalValue);
    
    if (!paymentResult.success) {
        alert('Erro ao registar pagamento: ' + paymentResult.error);
        return;
    }
    
    // 4. Redirecionar para página de confirmação
    window.location.href = `payment-confirmation.html?reference=${referencia}&amount=${orderResult.totalValue}&entity=244922`;
}
*/
