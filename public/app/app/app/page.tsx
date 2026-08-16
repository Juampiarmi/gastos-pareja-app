'use client';
import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

const USER_CECI = '11111111-1111-1111-1111-111111111111';
const USER_JUAMPI = '22222222-2222-2222-2222-222222222222';
const HOUSEHOLD_ID = '33333333-3333-3333-3333-333333333333';

export default function Home() {
  const [gastos, setGastos] = useState<any[]>([]);
  const [balances, setBalances] = useState<any[]>([]);
  const [categorias, setCategorias] = useState<any[]>([]);
  const [titulo, setTitulo] = useState('');
  const [monto, setMonto] = useState('');
  const [pagoPor, setPagoPor] = useState<string>(USER_JUAMPI);
  const [categoriaId, setCategoriaId] = useState<string>('');
  const [notas, setNotas] = useState('');
  const [cargando, setCargando] = useState(false);

  const cargarDatos = async () => {
    // 1. Balances
    const { data: bData } = await supabase.from('view_household_balances').select('*');
    if (bData) setBalances(bData);

    // 2. Categorías
    const { data: cData } = await supabase.from('categories').select('*').order('name');
    if (cData) {
      setCategorias(cData);
      if (cData.length > 0 && !categoriaId) setCategoriaId(cData[0].id);
    }

    // 3. Gastos
    const { data: gData } = await supabase
      .from('expenses')
      .select('*, profiles(full_name), categories(name)')
      .order('expense_date', { ascending: false })
      .order('created_at', { ascending: false });
    if (gData) setGastos(gData);
  };

  useEffect(() => {
    if (supabaseUrl && supabaseAnonKey) {
      cargarDatos();
    }
  }, []);

  const handleGuardarGasto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo || !monto || parseFloat(monto) <= 0) return;

    setCargando(true);
    const montoNum = parseFloat(monto);
    const splitMonto = montoNum / 2;

    // Crear el gasto
    const { data: nuevoGasto, error } = await supabase
      .from('expenses')
      .insert([
        {
          household_id: HOUSEHOLD_ID,
          category_id: categoriaId || null,
          paid_by: pagoPor,
          title: titulo,
          total_amount: montoNum,
          notes: notas || null,
        },
      ])
      .select()
      .single();

    if (!error && nuevoGasto) {
      // Crear splits 50/50
      await supabase.from('expense_splits').insert([
        { expense_id: nuevoGasto.id, user_id: USER_CECI, owed_amount: splitMonto, percentage: 50 },
        { expense_id: nuevoGasto.id, user_id: USER_JUAMPI, owed_amount: splitMonto, percentage: 50 },
      ]);

      setTitulo('');
      setMonto('');
      setNotas('');
      await cargarDatos();
    }
    setCargando(false);
  };

  const balanceJuampi = balances.find((b) => b.user_id === USER_JUAMPI)?.net_balance || 0;
  const balanceCeci = balances.find((b) => b.user_id === USER_CECI)?.net_balance || 0;

  return (
    <main className="max-w-md mx-auto min-h-screen bg-slate-900 text-slate-100 p-4 pb-24">
      {/* Header */}
      <div className="text-center py-4 border-b border-slate-800 mb-6">
        <h1 className="text-2xl font-black bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
          Gastos JP & Ceci 👫
        </h1>
        <p className="text-xs text-slate-400 mt-1">Control del hogar en vivo</p>
      </div>

      {/* Balance Card */}
      <div className="bg-slate-800/90 backdrop-blur rounded-2xl p-5 border border-slate-700 shadow-xl mb-6">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Balance Actual</span>
        <div className="mt-2 mb-4">
          {balanceJuampi < 0 ? (
            <div className="text-red-400 font-extrabold text-2xl">
              Juampi le debe a Ceci <br />
              <span className="text-3xl text-red-300 font-black">${Math.abs(balanceJuampi).toLocaleString('es-AR')}</span>
            </div>
          ) : balanceJuampi > 0 ? (
            <div className="text-emerald-400 font-extrabold text-2xl">
              Ceci le debe a Juampi <br />
              <span className="text-3xl text-emerald-300 font-black">${balanceJuampi.toLocaleString('es-AR')}</span>
            </div>
          ) : (
            <div className="text-emerald-400 font-bold text-2xl">¡Están a mano! 🙌</div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-700/80 text-xs text-slate-300">
          <div className="bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
            <span className="text-slate-400 block">Total pagó Ceci</span>
            <span className="text-sm font-bold text-white">
              ${(balances.find((b) => b.user_id === USER_CECI)?.total_paid || 0).toLocaleString('es-AR')}
            </span>
          </div>
          <div className="bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
            <span className="text-slate-400 block">Total pagó Juampi</span>
            <span className="text-sm font-bold text-white">
              ${(balances.find((b) => b.user_id === USER_JUAMPI)?.total_paid || 0).toLocaleString('es-AR')}
            </span>
          </div>
        </div>
      </div>

      {/* Formulario */}
      <form onSubmit={handleGuardarGasto} className="bg-slate-800/60 rounded-2xl p-4 border border-slate-700/80 mb-8 space-y-3">
        <h2 className="text-sm font-bold text-slate-300">Registrar nuevo gasto</h2>
        
        <div>
          <input
            type="text"
            placeholder="¿Qué compraron? (ej. Super, Carnicería)"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            required
            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder="Monto ($)"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            required
            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
          <select
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
          >
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <input
          type="text"
          placeholder="Notas / Detalle opcional"
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
        />

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setPagoPor(USER_JUAMPI)}
            className={`py-2.5 rounded-xl text-xs font-bold transition ${
              pagoPor === USER_JUAMPI
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-slate-700/60 text-slate-300'
            }`}
          >
            Pagó Juampi
          </button>
          <button
            type="button"
            onClick={() => setPagoPor(USER_CECI)}
            className={`py-2.5 rounded-xl text-xs font-bold transition ${
              pagoPor === USER_CECI
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-slate-700/60 text-slate-300'
            }`}
          >
            Pagó Ceci
          </button>
        </div>

        <button
          type="submit"
          disabled={cargando}
          className="w-full mt-2 bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] transition font-bold text-slate-950 py-3 rounded-xl text-sm"
        >
          {cargando ? 'Guardando...' : '+ Guardar Gasto'}
        </button>
      </form>

      {/* Historial */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Historial de Compras</h3>
        <div className="space-y-2.5">
          {gastos.map((g) => (
            <div key={g.id} className="bg-slate-800/80 border border-slate-700/60 p-3.5 rounded-xl flex justify-between items-center">
              <div>
                <p className="font-semibold text-sm text-white">{g.title}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {g.categories?.name || 'Varios'} • Pagó {g.profiles?.full_name} {g.notes ? `(${g.notes})` : ''}
                </p>
              </div>
              <span className="font-extrabold text-sm text-emerald-400">
                ${Number(g.total_amount).toLocaleString('es-AR')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
