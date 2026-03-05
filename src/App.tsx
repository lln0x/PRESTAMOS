/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Printer, User, CreditCard, Calendar, FileText, DollarSign, PlusCircle, Trash2, X, Search, UserPlus, Users, HelpCircle, Instagram, Facebook, Settings } from 'lucide-react';
// @ts-ignore - html2pdf.js doesn't have official types
import html2pdf from 'html2pdf.js';

interface Client {
  dni: string;
  nombre: string;
  celular: string;
  montoPrestamo: number;
  totalCuotas: number;
  interes: number;
  precioCuota: number | null;
  cuotasPagadas: number;
}

interface TicketData {
  empresaNombre: string;
  empresaRuc: string;
  empresaCelular: string;
  empresaDireccion: string;
  fecha: string;
  cliente: string;
  dni: string;
  concepto: string;
  nCuota: string;
  montoCuota: number;
  penalidad: number;
  otrosCobros: number;
  cuotasPendientes: string;
  cobradorNombre: string;
}

export default function App() {
  const [data, setData] = useState<TicketData>({
    empresaNombre: '',
    empresaRuc: '',
    empresaCelular: '',
    empresaDireccion: '',
    fecha: new Date().toISOString().split('T')[0],
    cliente: '',
    dni: '',
    concepto: 'MENSUALIDAD',
    nCuota: '1',
    montoCuota: 0,
    penalidad: 0,
    otrosCobros: 0,
    cuotasPendientes: '',
    cobradorNombre: ''
  });

  const [logo, setLogo] = useState<string | null>(null);
  const [clients, setClients] = useState<Client[]>(() => {
    const saved = localStorage.getItem('sistema_cobranza_clients');
    return saved ? JSON.parse(saved) : [];
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUserListOpen, setIsUserListOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState(false);
  const [clientSearchTerm, setClientSearchTerm] = useState('');
  const [newClient, setNewClient] = useState<Client>({ 
    dni: '', 
    nombre: '', 
    celular: '', 
    montoPrestamo: 0,
    totalCuotas: 12, 
    interes: 0,
    precioCuota: null,
    cuotasPagadas: 0 
  });
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem('sistema_cobranza_clients', JSON.stringify(clients));
  }, [clients]);

  // Load company data from localStorage on mount
  useEffect(() => {
    const savedCompany = localStorage.getItem('sistema_cobranza_empresa');
    if (savedCompany) {
      const companyInfo = JSON.parse(savedCompany);
      setData(prev => ({
        ...prev,
        ...companyInfo
      }));
    }
  }, []);

  // Save company data to localStorage whenever it changes
  useEffect(() => {
    const companyInfo = {
      empresaNombre: data.empresaNombre,
      empresaRuc: data.empresaRuc,
      empresaCelular: data.empresaCelular,
      empresaDireccion: data.empresaDireccion,
      cobradorNombre: data.cobradorNombre
    };
    localStorage.setItem('sistema_cobranza_empresa', JSON.stringify(companyInfo));
  }, [data.empresaNombre, data.empresaRuc, data.empresaCelular, data.empresaDireccion, data.cobradorNombre]);

  const totalPago = Number(data.montoCuota) + Number(data.penalidad) + Number(data.otrosCobros);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleDniKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const foundClient = clients.find(c => c.dni === data.dni);
      if (foundClient) {
        // Verificar si el cliente ya completó sus cuotas
        if (foundClient.cuotasPagadas >= foundClient.totalCuotas) {
          alert(`¡ATENCIÓN! El cliente ${foundClient.nombre} ya completó el pago de todas sus cuotas (${foundClient.cuotasPagadas}/${foundClient.totalCuotas}).\n\nDebe editar el préstamo (monto o cuotas) para poder realizar nuevos cobros.`);
          setNewClient({
            ...foundClient,
            interes: foundClient.interes || 0
          });
          setIsModalOpen(true);
          return;
        }

        const proximaCuota = foundClient.cuotasPagadas + 1;
        const pendientes = Math.max(0, foundClient.totalCuotas - proximaCuota);
        
        setData(prev => ({ 
          ...prev, 
          cliente: foundClient.nombre,
          montoCuota: foundClient.precioCuota || prev.montoCuota,
          nCuota: proximaCuota.toString(),
          cuotasPendientes: pendientes.toString()
        }));
      } else {
        setNewClient({ 
          dni: data.dni, 
          nombre: '', 
          celular: '', 
          montoPrestamo: 0,
          totalCuotas: 12, 
          interes: 0,
          precioCuota: null,
          cuotasPagadas: 0 
        });
        setIsModalOpen(true);
      }
    }
  };

  const handleSaveClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClient.dni || !newClient.nombre) return;

    const existingIndex = clients.findIndex(c => c.dni === newClient.dni);
    if (existingIndex >= 0) {
      const updated = [...clients];
      updated[existingIndex] = { ...clients[existingIndex], ...newClient };
      setClients(updated);
    } else {
      setClients([...clients, newClient]);
    }

    const proximaCuota = newClient.cuotasPagadas + 1;
    const pendientes = Math.max(0, newClient.totalCuotas - proximaCuota);

    setData(prev => ({ 
      ...prev, 
      dni: newClient.dni, 
      cliente: newClient.nombre,
      montoCuota: newClient.precioCuota || prev.montoCuota,
      nCuota: proximaCuota.toString(),
      cuotasPendientes: pendientes.toString()
    }));
    setIsModalOpen(false);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogo(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const [isPrinting, setIsPrinting] = useState(false);

  const handlePrint = async () => {
    setIsPrinting(true);
    
    const element = document.getElementById('ticket-container');
    if (!element) {
      alert("No se pudo encontrar el ticket. Por favor, intente de nuevo.");
      setIsPrinting(false);
      return;
    }

    const filename = `${data.cliente || 'CLIENTE'} - Cuota ${data.nCuota || '0'}.pdf`;

    const opt: any = {
      margin: 0,
      filename: filename,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { 
        scale: 2, 
        useCORS: true,
        letterRendering: true,
        logging: false,
        // Evitar que html2canvas intente procesar colores oklch fallidos
        onclone: (clonedDoc: Document) => {
          const allElements = clonedDoc.getElementsByTagName('*');
          for (let i = 0; i < allElements.length; i++) {
            const el = allElements[i] as HTMLElement;
            const style = window.getComputedStyle(el);
            
            // Si el color computado contiene oklch, lo forzamos a algo seguro
            if (style.color.includes('oklch')) el.style.setProperty('color', '#000000', 'important');
            if (style.backgroundColor.includes('oklch')) el.style.setProperty('background-color', 'transparent', 'important');
            if (style.borderColor.includes('oklch')) el.style.setProperty('border-color', '#000000', 'important');
            if (style.fill.includes('oklch')) el.style.setProperty('fill', '#000000', 'important');
            if (style.stroke.includes('oklch')) el.style.setProperty('stroke', '#000000', 'important');
          }
          
          const ticket = clonedDoc.getElementById('ticket-container');
          if (ticket) {
            ticket.style.setProperty('color', '#000000', 'important');
            ticket.style.setProperty('background-color', '#ffffff', 'important');
          }
        }
      },
      jsPDF: { 
        unit: 'mm', 
        format: [80, 150], // Formato de ticket 80mm
        orientation: 'portrait' 
      }
    };

    try {
      // Generar y guardar el PDF automáticamente
      await html2pdf().set(opt).from(element).save();
      
      // Intentar abrir el diálogo de impresión del sistema también
      window.print();
      
      // Actualizar el progreso del cliente después de imprimir
      const foundClientIndex = clients.findIndex(c => c.dni === data.dni);
      if (foundClientIndex >= 0) {
        const updatedClients = [...clients];
        const currentCuota = parseInt(data.nCuota);
        if (currentCuota > updatedClients[foundClientIndex].cuotasPagadas) {
          updatedClients[foundClientIndex].cuotasPagadas = currentCuota;
          setClients(updatedClients);
        }
      }
    } catch (error) {
      console.error("Error al generar PDF o imprimir:", error);
      alert("Hubo un problema al generar el PDF. Por favor, intente de nuevo.");
    } finally {
      setIsPrinting(false);
    }
  };

  const handleDeleteClient = (dni: string) => {
    if (confirm('¿Está seguro de eliminar a este cliente?')) {
      setClients(prev => prev.filter(c => c.dni !== dni));
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 p-4 md:p-8 font-sans text-stone-900">
      <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Form Section */}
        <div className="bg-white rounded-2xl shadow-xl p-6 border border-stone-200 no-print overflow-y-auto max-h-[90vh]">
          <div className="flex items-center justify-between mb-6 border-b border-stone-100 pb-4">
            <div className="flex items-center gap-2">
              <CreditCard className="text-emerald-600" size={24} />
              <h1 className="text-xl font-bold tracking-tight">Cobranza de Mensualidades</h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsCompanyModalOpen(true)}
                className="p-1.5 text-stone-400 hover:text-emerald-600 transition-colors"
                title="Configurar Empresa"
              >
                <Settings size={20} />
              </button>
              <button
                onClick={() => setIsAboutModalOpen(true)}
                className="p-1.5 text-stone-400 hover:text-emerald-600 transition-colors"
                title="Información"
              >
                <HelpCircle size={20} />
              </button>
              <button
                onClick={() => setIsUserListOpen(true)}
                className="flex items-center gap-2 px-3 py-1.5 bg-stone-100 text-stone-600 rounded-lg hover:bg-stone-200 transition-all text-sm font-bold"
                title="Ver Clientes"
              >
                <Users size={18} />
                <span className="hidden sm:inline">Clientes</span>
              </button>
            </div>
          </div>

          <div className="space-y-6">
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-stone-700 uppercase tracking-wider flex items-center gap-2">
                <DollarSign size={16} className="text-emerald-600" /> Registro de Cobranza
              </h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold uppercase tracking-wider text-stone-500 flex items-center gap-1">
                    <Calendar size={12} /> Fecha
                  </label>
                  <input
                    type="date"
                    name="fecha"
                    value={data.fecha}
                    readOnly
                    className="w-full p-2 border border-stone-200 rounded-lg bg-stone-50 text-stone-500 cursor-not-allowed outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold uppercase tracking-wider text-stone-500 flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1"><User size={12} /> DNI</span>
                    <span className="text-[9px] text-stone-400 normal-case font-normal">Enter para buscar</span>
                  </label>
                    <div className="relative">
                      <input
                        type="text"
                        name="dni"
                        placeholder="DNI del cliente"
                        value={data.dni}
                        onChange={handleChange}
                        onKeyDown={handleDniKeyDown}
                        className="w-full p-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none transition-all pr-16"
                      />
                      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                        {data.dni && (
                          <button
                            type="button"
                            onClick={() => setData(prev => ({ ...prev, dni: '', cliente: '', montoCuota: 0, nCuota: '1', cuotasPendientes: '' }))}
                            className="text-stone-300 hover:text-red-500 transition-colors p-1"
                            title="Limpiar"
                          >
                            <X size={14} />
                          </button>
                        )}
                        <button 
                          type="button"
                          onClick={() => {
                            const found = clients.find(c => c.dni === data.dni);
                            if (found) {
                              setNewClient({
                                ...found,
                                interes: found.interes || 0
                              });
                            } else {
                              setNewClient({ 
                                dni: data.dni, 
                                nombre: '', 
                                celular: '', 
                                montoPrestamo: 0,
                                totalCuotas: 12, 
                                interes: 0,
                                precioCuota: null,
                                cuotasPagadas: 0 
                              });
                            }
                            setIsModalOpen(true);
                          }}
                          className={`transition-colors p-1 ${clients.some(c => c.dni === data.dni) ? 'text-emerald-600 hover:text-emerald-700' : 'text-stone-400 hover:text-emerald-600'}`}
                          title={clients.some(c => c.dni === data.dni) ? "Editar Datos del Cliente" : "Registrar Nuevo Cliente"}
                        >
                          {clients.some(c => c.dni === data.dni) ? <Settings size={18} /> : <UserPlus size={18} />}
                        </button>
                      </div>
                    </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">Cliente</label>
                <input
                  type="text"
                  name="cliente"
                  placeholder="Nombre completo del cliente"
                  value={data.cliente}
                  readOnly
                  className="w-full p-2 border border-stone-200 rounded-lg bg-stone-50 text-stone-500 cursor-not-allowed outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">Concepto</label>
                <input
                  type="text"
                  name="concepto"
                  placeholder="Ej: Mensualidad Marzo"
                  value={data.concepto}
                  onChange={handleChange}
                  className="w-full p-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">N° de Cuota</label>
                  <input
                    type="text"
                    name="nCuota"
                    value={data.nCuota}
                    readOnly
                    className="w-full p-2 border border-stone-200 rounded-lg bg-stone-50 text-stone-500 cursor-not-allowed outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">Monto Cuota S/.</label>
                  <input
                    type="number"
                    name="montoCuota"
                    value={data.montoCuota}
                    readOnly
                    className="w-full p-2 border border-stone-200 rounded-lg bg-stone-50 text-stone-500 cursor-not-allowed outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">Penalidad / Mora S/.</label>
                  <input
                    type="number"
                    name="penalidad"
                    value={data.penalidad}
                    onChange={handleChange}
                    className="w-full p-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">Otros Cobros S/.</label>
                  <input
                    type="number"
                    name="otrosCobros"
                    value={data.otrosCobros}
                    onChange={handleChange}
                    className="w-full p-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">Cuotas Pendientes</label>
                <input
                  type="text"
                  name="cuotasPendientes"
                  placeholder="Ej: 2 cuotas"
                  value={data.cuotasPendientes}
                  readOnly
                  className="w-full p-2 border border-stone-200 rounded-lg bg-stone-50 text-stone-500 cursor-not-allowed outline-none"
                />
              </div>

              <div className="pt-4 space-y-4">
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-2 p-2 border-2 border-dashed border-stone-300 rounded-lg text-stone-500 hover:border-emerald-500 hover:text-emerald-600 transition-all text-sm font-medium"
                  >
                    <PlusCircle size={18} /> {logo ? 'Cambiar Logo' : 'Subir Logo'}
                  </button>
                  {logo && (
                    <button
                      onClick={() => setLogo(null)}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-all"
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleLogoUpload}
                    accept="image/*"
                    className="hidden"
                  />
                </div>

                <button
                  type="button"
                  onClick={handlePrint}
                  disabled={isPrinting || !data.cliente || !data.dni}
                  className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 disabled:opacity-50"
                >
                  <Printer size={20} /> {isPrinting ? 'Preparando...' : 'Imprimir Ticket'}
                </button>
                {isPrinting && (
                  <p className="text-center text-xs text-emerald-600 font-medium animate-pulse mt-2">
                    Si el diálogo no abre, intente abrir la app en una nueva pestaña.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Preview Section */}
        <div className="flex flex-col items-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-stone-400 mb-4 no-print">Vista Previa (80mm)</p>
          
          <div id="ticket-container" className="ticket-shadow bg-white w-[80mm] min-h-[120mm] p-4 text-black font-mono text-[12px] leading-tight">
            {/* Logo Area */}
            <div className="flex flex-col items-center mb-4 text-center">
              {logo ? (
                <img src={logo} alt="Logo" className="max-w-[60mm] max-h-[30mm] object-contain mb-2" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-12 h-12 border border-dashed border-stone-300 rounded-full flex items-center justify-center text-stone-300 mb-2 no-print">
                  LOGO
                </div>
              )}
              
              {data.empresaNombre && <h1 className="font-bold text-sm uppercase leading-tight">{data.empresaNombre}</h1>}
              {data.empresaRuc && <p className="text-[10px]">RUC: {data.empresaRuc}</p>}
              {data.empresaDireccion && <p className="text-[9px]">{data.empresaDireccion}</p>}
              {data.empresaCelular && <p className="text-[9px]">Cel: {data.empresaCelular}</p>}

              <h2 className="text-center font-bold text-xs uppercase mt-2 border-y border-black py-1 w-full">Comprobante de Pago</h2>
            </div>

            {/* Ticket Content */}
            <div className="space-y-1">
              <div className="flex justify-between">
                <span>FECHA:</span>
                <span className="font-bold">{data.fecha}</span>
              </div>
              <div className="flex flex-col">
                <span>CLIENTE:</span>
                <span className="font-bold uppercase">{data.cliente || '---'}</span>
              </div>
              <div className="flex justify-between">
                <span>DNI:</span>
                <span className="font-bold">{data.dni || '---'}</span>
              </div>
              
              <div className="w-full border-b border-dashed border-black my-2"></div>
              
              <div className="flex flex-col">
                <span>CONCEPTO:</span>
                <span className="font-bold uppercase">{data.concepto}</span>
              </div>
              <div className="flex justify-between">
                <span>N° DE CUOTA:</span>
                <span className="font-bold">{data.nCuota}</span>
              </div>
              
              <div className="w-full border-b border-stone-100 my-2"></div>

              <div className="flex justify-between">
                <span>MONTO DE CUOTA:</span>
                <span>S/. {Number(data.montoCuota).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>PENALIDAD / MORA:</span>
                <span>S/. {Number(data.penalidad).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>OTROS COBROS:</span>
                <span>S/. {Number(data.otrosCobros).toFixed(2)}</span>
              </div>

              <div className="w-full border-b-2 border-black my-2"></div>

              <div className="flex justify-between text-sm font-bold">
                <span>TOTAL PAGO S/.</span>
                <span>{totalPago.toFixed(2)}</span>
              </div>

              <div className="w-full border-b border-dashed border-black my-2"></div>

              <div className="flex flex-col">
                <span className="text-[10px]">CUOTAS PENDIENTES:</span>
                <span className="font-bold">{data.cuotasPendientes || '0'}</span>
              </div>

              <div className="mt-12 flex flex-col items-center">
                <div className="w-[60mm] border-b border-black"></div>
                <span className="text-[10px] mt-1 text-center uppercase">
                  {data.cobradorNombre || 'ENCARGO DE COBRANZA'}
                </span>
                <span className="text-[9px] uppercase">Nombre y Firma</span>
              </div>

              <div className="mt-8 text-center text-[9px] italic opacity-50">
                Gracias por su puntualidad
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media screen {
          .ticket-shadow {
            box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
          }
        }

        /* Fix para html2canvas y oklch */
        #ticket-container {
          color: #000000 !important;
          background-color: #ffffff !important;
        }
        
        #ticket-container * {
          border-color: #000000 !important;
        }

        @media print {
          @page {
            size: 80mm auto;
            margin: 0;
          }
          /* Ocultar todo por defecto */
          body * {
            visibility: hidden !important;
          }
          /* Mostrar solo el contenedor del ticket y sus hijos */
          #ticket-container, #ticket-container * {
            visibility: visible !important;
          }
          #ticket-container {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 80mm !important;
            margin: 0 !important;
            padding: 5mm !important;
            display: block !important;
            box-shadow: none !important;
            border: none !important;
            background: white !important;
            z-index: 9999 !important;
            color: #000000 !important;
          }
          /* Asegurar que no haya otros elementos que ocupen espacio */
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Modal Flotante para Registro de Clientes */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm no-print">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="bg-emerald-600 p-4 text-white flex items-center justify-between">
              <h3 className="font-bold flex items-center gap-2">
                <UserPlus size={20} /> Registro de Cliente
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="hover:bg-white/20 p-1 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleSaveClient} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-500 uppercase">DNI / Documento</label>
                  <input
                    type="text"
                    required
                    value={newClient.dni}
                    onChange={(e) => setNewClient({ ...newClient, dni: e.target.value })}
                    className="w-full p-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm"
                    placeholder="Ingrese DNI"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-500 uppercase">Celular</label>
                  <input
                    type="text"
                    value={newClient.celular}
                    onChange={(e) => setNewClient({ ...newClient, celular: e.target.value })}
                    className="w-full p-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm"
                    placeholder="999 999 999"
                  />
                </div>
              </div>
              
              <div className="space-y-1">
                <label className="text-xs font-bold text-stone-500 uppercase">Nombre Completo</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newClient.nombre}
                  onChange={(e) => setNewClient({ ...newClient, nombre: e.target.value })}
                  className="w-full p-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm"
                  placeholder="Nombre del cliente"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-500 uppercase">Monto del Préstamo S/.</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newClient.montoPrestamo || ''}
                    onChange={(e) => {
                      const monto = parseFloat(e.target.value) || 0;
                      const cuotas = newClient.totalCuotas || 1;
                      const interes = newClient.interes || 0;
                      const totalConInteres = monto + (monto * (interes / 100));
                      setNewClient({ 
                        ...newClient, 
                        montoPrestamo: monto,
                        precioCuota: Number((totalConInteres / cuotas).toFixed(2))
                      });
                    }}
                    className="w-full p-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm"
                    placeholder="Ej: 1200"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-500 uppercase">Total de Cuotas</label>
                  <input
                    type="number"
                    required
                    value={newClient.totalCuotas}
                    onChange={(e) => {
                      const cuotas = parseInt(e.target.value) || 1;
                      const monto = newClient.montoPrestamo || 0;
                      const interes = newClient.interes || 0;
                      const totalConInteres = monto + (monto * (interes / 100));
                      setNewClient({ 
                        ...newClient, 
                        totalCuotas: cuotas,
                        precioCuota: Number((totalConInteres / cuotas).toFixed(2))
                      });
                    }}
                    className="w-full p-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm"
                    placeholder="Ej: 12"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-stone-500 uppercase">Porcentaje de Interés (%)</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={newClient.interes}
                  onChange={(e) => {
                    const interes = parseFloat(e.target.value) || 0;
                    const monto = newClient.montoPrestamo || 0;
                    const cuotas = newClient.totalCuotas || 1;
                    const totalConInteres = monto + (monto * (interes / 100));
                    setNewClient({ 
                      ...newClient, 
                      interes: interes,
                      precioCuota: Number((totalConInteres / cuotas).toFixed(2))
                    });
                  }}
                  className="w-full p-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm"
                  placeholder="Ej: 20"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-stone-500 uppercase">Precio Mensual S/. (Calculado)</label>
                <input
                  type="number"
                  step="0.01"
                  value={newClient.precioCuota === null ? '' : newClient.precioCuota}
                  readOnly
                  className="w-full p-2 border border-stone-200 rounded-lg bg-stone-50 text-stone-500 cursor-not-allowed outline-none transition-all text-sm"
                  placeholder="Se calcula automáticamente"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-stone-500 uppercase">Cuotas ya pagadas</label>
                <input
                  type="number"
                  value={newClient.cuotasPagadas}
                  onChange={(e) => setNewClient({ ...newClient, cuotasPagadas: parseInt(e.target.value) || 0 })}
                  className="w-full p-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm"
                  placeholder="Ej: 0"
                />
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-3 px-4 border border-stone-200 rounded-xl font-bold text-stone-600 hover:bg-stone-50 transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 px-4 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100"
                >
                  Guardar Cliente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Información / Redes Sociales */}
      {isAboutModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md no-print">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in duration-300">
            <div className="relative h-32 bg-emerald-600 flex items-center justify-center overflow-hidden">
              <div className="absolute inset-0 opacity-20">
                <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white via-transparent to-transparent"></div>
              </div>
              <h3 className="text-white text-2xl font-black tracking-tighter uppercase italic">POS Solution</h3>
              <button 
                onClick={() => setIsAboutModalOpen(false)}
                className="absolute top-4 right-4 text-white/80 hover:text-white hover:bg-white/20 p-1.5 rounded-full transition-all"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-8 text-center space-y-6">
              <div className="space-y-2">
                <h4 className="text-xl font-bold text-stone-800">POS Solution Group</h4>
                <p className="text-sm text-stone-500 leading-relaxed">
                  Soluciones tecnológicas para tu negocio. <br />
                  ¡Síguenos en nuestras redes sociales!
                </p>
              </div>

              <div className="flex justify-center items-center gap-8">
                <a 
                  href="https://www.facebook.com/profile.php?id=61584020012816" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-stone-400 hover:text-[#1877F2] transform hover:scale-125 transition-all duration-300"
                  title="Facebook"
                >
                  <Facebook size={32} strokeWidth={1.5} />
                </a>
                <a 
                  href="https://www.instagram.com/possolutiongroup" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-stone-400 hover:text-[#E4405F] transform hover:scale-125 transition-all duration-300"
                  title="Instagram"
                >
                  <Instagram size={32} strokeWidth={1.5} />
                </a>
                <a 
                  href="https://www.tiktok.com/@possolutiongroup" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-stone-400 hover:text-black transform hover:scale-125 transition-all duration-300"
                  title="TikTok"
                >
                  <svg 
                    viewBox="0 0 24 24" 
                    width="30" 
                    height="30" 
                    fill="currentColor"
                    className="mb-0.5"
                  >
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.1z"/>
                  </svg>
                </a>
              </div>

              <div className="pt-4">
                <button
                  onClick={() => setIsAboutModalOpen(false)}
                  className="w-full py-3 bg-stone-900 text-white rounded-2xl font-bold hover:bg-stone-800 transition-all shadow-lg"
                >
                  Entendido
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Lista de Usuarios */}
      {isUserListOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm no-print">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="bg-stone-800 p-4 text-white flex items-center justify-between">
              <h3 className="font-bold flex items-center gap-2">
                <Users size={20} /> Lista de Clientes Registrados
              </h3>
              <button 
                onClick={() => setIsUserListOpen(false)}
                className="hover:bg-white/20 p-1 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 bg-stone-100 border-b border-stone-200">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={18} />
                <input
                  type="text"
                  placeholder="Buscar por DNI o Nombre..."
                  value={clientSearchTerm}
                  onChange={(e) => setClientSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                />
              </div>
            </div>
            
            <div className="p-0 max-h-[60vh] overflow-y-auto">
              {clients.filter(c => 
                c.dni.toLowerCase().includes(clientSearchTerm.toLowerCase()) || 
                c.nombre.toLowerCase().includes(clientSearchTerm.toLowerCase())
              ).length === 0 ? (
                <div className="p-12 text-center text-stone-400">
                  <User size={48} className="mx-auto mb-4 opacity-20" />
                  <p>No se encontraron clientes.</p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-stone-50 sticky top-0 z-10">
                    <tr>
                      <th className="p-4 text-[10px] font-bold text-stone-500 uppercase border-b">DNI</th>
                      <th className="p-4 text-[10px] font-bold text-stone-500 uppercase border-b">Nombre</th>
                      <th className="p-4 text-[10px] font-bold text-stone-500 uppercase border-b">Préstamo</th>
                      <th className="p-4 text-[10px] font-bold text-stone-500 uppercase border-b">Celular</th>
                      <th className="p-4 text-[10px] font-bold text-stone-500 uppercase border-b">Progreso</th>
                      <th className="p-4 text-[10px] font-bold text-stone-500 uppercase border-b text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {clients
                      .filter(c => 
                        c.dni.toLowerCase().includes(clientSearchTerm.toLowerCase()) || 
                        c.nombre.toLowerCase().includes(clientSearchTerm.toLowerCase())
                      )
                      .map((client) => (
                        <tr key={client.dni} className="hover:bg-stone-50 transition-colors">
                          <td className="p-4 text-sm font-mono">{client.dni}</td>
                          <td className="p-4 text-sm font-bold">{client.nombre}</td>
                          <td className="p-4 text-sm text-emerald-600 font-bold">S/. {client.montoPrestamo?.toFixed(2) || '0.00'}</td>
                          <td className="p-4 text-sm text-stone-600">{client.celular || '---'}</td>
                          <td className="p-4 text-xs">
                            <div className="flex flex-col gap-1">
                              <span className={`${client.cuotasPagadas >= client.totalCuotas ? 'bg-stone-100 text-stone-500' : 'bg-emerald-50 text-emerald-700'} px-2 py-1 rounded-full font-bold text-center inline-block w-fit`}>
                                {client.cuotasPagadas}/{client.totalCuotas}
                              </span>
                              {client.cuotasPagadas >= client.totalCuotas && (
                                <span className="text-[9px] text-red-500 font-bold uppercase">Bloqueado</span>
                              )}
                            </div>
                          </td>
                          <td className="p-4 text-right">
                            <button
                              onClick={() => handleDeleteClient(client.dni)}
                              className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                              title="Eliminar Cliente"
                            >
                              <Trash2 size={18} />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>
            
            <div className="p-4 bg-stone-50 border-t border-stone-100 flex justify-end">
              <button
                onClick={() => setIsUserListOpen(false)}
                className="py-2 px-6 bg-stone-800 text-white rounded-xl font-bold hover:bg-stone-900 transition-all"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal Configuración de Empresa */}
      {isCompanyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm no-print">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="bg-emerald-600 p-4 text-white flex items-center justify-between">
              <h3 className="font-bold flex items-center gap-2">
                <Settings size={20} /> Datos de la Empresa
              </h3>
              <button 
                onClick={() => setIsCompanyModalOpen(false)}
                className="hover:bg-white/20 p-1 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="bg-stone-50 p-4 rounded-xl space-y-4 border border-stone-100">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-500 uppercase">Nombre de la Empresa</label>
                  <input
                    type="text"
                    name="empresaNombre"
                    placeholder="Nombre de tu negocio"
                    value={data.empresaNombre}
                    onChange={handleChange}
                    className="w-full p-2 text-sm border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-500 uppercase">RUC</label>
                  <input
                    type="text"
                    name="empresaRuc"
                    placeholder="Número de RUC"
                    value={data.empresaRuc}
                    onChange={handleChange}
                    className="w-full p-2 text-sm border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-500 uppercase">Celular de Contacto</label>
                  <input
                    type="text"
                    name="empresaCelular"
                    placeholder="999 999 999"
                    value={data.empresaCelular}
                    onChange={handleChange}
                    className="w-full p-2 text-sm border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-500 uppercase">Dirección Física</label>
                  <input
                    type="text"
                    name="empresaDireccion"
                    placeholder="Calle, Av, Distrito"
                    value={data.empresaDireccion}
                    onChange={handleChange}
                    className="w-full p-2 text-sm border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-500 uppercase">Nombre del Cobrador (Por defecto)</label>
                  <input
                    type="text"
                    name="cobradorNombre"
                    placeholder="Nombre del cobrador"
                    value={data.cobradorNombre}
                    onChange={handleChange}
                    className="w-full p-2 text-sm border border-stone-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                  />
                </div>
              </div>

              <button
                onClick={() => setIsCompanyModalOpen(false)}
                className="w-full py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-all shadow-lg"
              >
                Guardar Configuración
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
