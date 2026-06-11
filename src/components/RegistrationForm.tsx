import React, { useState, ChangeEvent } from 'react';
import { motion } from 'motion/react';
import { User, CreditCard, Mail, Phone, Calendar, MapPin, CheckCircle, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import { Participant } from '../types.js';

// Brazilian states definition
const BRAZILIAN_STATES = [
  { value: 'AC', label: 'Acre (AC)' },
  { value: 'AL', label: 'Alagoas (AL)' },
  { value: 'AM', label: 'Amazonas (AM)' },
  { value: 'AP', label: 'Amapá (AP)' },
  { value: 'BA', label: 'Bahia (BA)' },
  { value: 'CE', label: 'Ceará (CE)' },
  { value: 'DF', label: 'Distrito Federal (DF)' },
  { value: 'ES', label: 'Espírito Santo (ES)' },
  { value: 'GO', label: 'Goiás (GO)' },
  { value: 'MA', label: 'Maranhão (MA)' },
  { value: 'MG', label: 'Minas Gerais (MG)' },
  { value: 'MS', label: 'Mato Grosso do Sul (MS)' },
  { value: 'MT', label: 'Mato Grosso (MT)' },
  { value: 'PA', label: 'Pará (PA)' },
  { value: 'PB', label: 'Paraíba (PB)' },
  { value: 'PE', label: 'Pernambuco (PE)' },
  { value: 'PI', label: 'Piauí (PI)' },
  { value: 'PR', label: 'Paraná (PR)' },
  { value: 'RJ', label: 'Rio de Janeiro (RJ)' },
  { value: 'RN', label: 'Rio Grande do Norte (RN)' },
  { value: 'RO', label: 'Rondônia (RO)' },
  { value: 'RR', label: 'Roraima (RR)' },
  { value: 'RS', label: 'Rio Grande do Sul (RS)' },
  { value: 'SC', label: 'Santa Catarina (SC)' },
  { value: 'SE', label: 'Sergipe (SE)' },
  { value: 'SP', label: 'São Paulo (SP)' },
  { value: 'TO', label: 'Tocantins (TO)' }
];

// Local Validation helper for Client feedback
function clientValidateCPF(cpf: string): boolean {
  const cleanCPF = cpf.replace(/\D/g, '');
  if (cleanCPF.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cleanCPF)) return false;
  let sum = 0;
  let remainder;
  for (let i = 1; i <= 9; i++) sum += parseInt(cleanCPF.substring(i - 1, i)) * (11 - i);
  remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(cleanCPF.substring(9, 10))) return false;
  sum = 0;
  for (let i = 1; i <= 10; i++) sum += parseInt(cleanCPF.substring(i - 1, i)) * (12 - i);
  remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(cleanCPF.substring(10, 11))) return false;
  return true;
}

interface RegistrationFormProps {
  onSuccess: (p: Participant) => void;
}

export default function RegistrationForm({ onSuccess }: RegistrationFormProps) {
  const [formData, setFormData] = useState({
    name: '',
    cpf: '',
    whatsapp: '',
    email: '',
    birthDate: '',
    city: '',
    state: ''
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Input masks execution
  const handleCpfChange = (e: ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value.replace(/\D/g, '');
    if (raw.length > 11) raw = raw.slice(0, 11);
    
    // Apply CPF formatting
    const formatted = raw
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
      
    setFormData(prev => ({ ...prev, cpf: formatted }));
    
    if (errors.cpf) {
      setErrors(prev => ({ ...prev, cpf: '' }));
    }
  };

  const handlePhoneChange = (e: ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value.replace(/\D/g, '');
    if (raw.length > 11) raw = raw.slice(0, 11);
    
    // Apply WhatsApp/Phone format
    let formatted = raw;
    if (raw.length > 2) {
      formatted = `(${raw.slice(0, 2)}) ` + raw.slice(2);
    }
    if (raw.length > 7) {
      formatted = `(${raw.slice(0, 2)}) ${raw.slice(2, 7)}-${raw.slice(7)}`;
    }
    
    setFormData(prev => ({ ...prev, whatsapp: formatted }));
    
    if (errors.whatsapp) {
      setErrors(prev => ({ ...prev, whatsapp: '' }));
    }
  };

  const handleTextChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const handleCheckboxChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: checked }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  // Age calculations
  const validateAge = (dobString: string): boolean => {
    if (!dobString) return false;
    const dob = new Date(dobString);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return age >= 18;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    
    const newErrors: Record<string, string> = {};
    
    // Validation rules
    if (formData.name.trim().length < 3) {
      newErrors.name = 'Nome deve conter pelo menos o sobrenome (mínimo de 3 letras)';
    }
    
    const plainCpf = formData.cpf.replace(/\D/g, '');
    if (plainCpf.length !== 11) {
      newErrors.cpf = 'Insira o CPF completo';
    } else if (!clientValidateCPF(plainCpf)) {
      newErrors.cpf = 'CPF inválido. Verifique os dígitos.';
    }
    
    const plainPhone = formData.whatsapp.replace(/\D/g, '');
    if (plainPhone.length < 10) {
      newErrors.whatsapp = 'Insira o WhatsApp completo com DDD';
    }
    
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'E-mail inválido';
    }
    
    if (!formData.city.trim()) {
      newErrors.city = 'Preencha a cidade';
    }
    
    if (!formData.state) {
      newErrors.state = 'Selecione o estado';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...formData,
          name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          termsAccepted: true,
          lgpdConsent: true
        })
      });

      let resData: any = {};
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        resData = await response.json();
      } else {
        const text = await response.text();
        console.warn('Non-JSON server response:', text);
      }

      if (!response.ok) {
        throw new Error(resData.error || `Servidor temporariamente indisponível ou em manutenção (${response.status}). Por favor, aguarde alguns instantes e tente novamente.`);
      }

      if (!resData.participant) {
        throw new Error('Falha no processamento do cadastro. Tente novamente.');
      }

      // Handover back to App.tsx
      onSuccess(resData.participant);
    } catch (err: any) {
      setSubmitError(err.message || 'Houve um erro de rede. Aguarde e tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-gray-950/80 backdrop-blur-xl border border-gray-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden" id="cadastro-form-container">
      {/* Decorative glows */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-3xl"></div>
      <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-yellow-500/5 rounded-full blur-3xl"></div>
      
      <div className="text-center mb-6">
        <h3 className="text-xl sm:text-2xl font-bold text-gray-100 flex items-center justify-center gap-2">
          <ShieldCheck className="text-amber-500 w-6 h-6 shrink-0" />
          Participar Gratuitamente do Sorteio
        </h3>
        <p className="text-xs sm:text-sm text-gray-400 mt-1 max-w-md mx-auto">
          Preencha seus dados reais com segurança. Nós protegemos suas informações de acordo com a LGPD.
        </p>
      </div>

      {submitError && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 p-4 bg-red-950/40 border border-red-500/30 text-red-400 rounded-2xl flex items-start gap-2 text-xs sm:text-sm"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{submitError}</span>
        </motion.div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Name group */}
        <div>
          <label className="text-xs font-semibold text-gray-400 uppercase tracking-widest block mb-1">Nome Completo</label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-500">
              <User className="w-5 h-5" />
            </span>
            <input 
              id="name-input"
              type="text"
              name="name"
              placeholder="Digite seu nome completo"
              value={formData.name}
              onChange={handleTextChange}
              disabled={loading}
              className={`w-full bg-gray-900 border ${errors.name ? 'border-red-500/60 focus:border-red-500' : 'border-gray-800 focus:border-amber-500'} focus:outline-none rounded-xl py-3 pl-10 pr-4 text-xs sm:text-sm text-gray-200 transition-colors`}
            />
          </div>
          {errors.name && <span className="text-[11px] text-red-500 mt-1 block">{errors.name}</span>}
        </div>

        {/* Double layout: CPF and Whatsapp */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-gray-400 uppercase tracking-widest block mb-1">CPF</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-500">
                <CreditCard className="w-5 h-5" />
              </span>
              <input 
                id="cpf-input"
                type="text"
                name="cpf"
                placeholder="000.000.000-00"
                value={formData.cpf}
                onChange={handleCpfChange}
                disabled={loading}
                className={`w-full bg-gray-900 border ${errors.cpf ? 'border-red-500/60 focus:border-red-500' : 'border-gray-800 focus:border-amber-500'} focus:outline-none rounded-xl py-3 pl-10 pr-4 text-xs sm:text-sm text-gray-200 transition-colors`}
              />
            </div>
            {errors.cpf && <span className="text-[11px] text-red-500 mt-1 block">{errors.cpf}</span>}
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-400 uppercase tracking-widest block mb-1">WhatsApp (DDD)</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-500">
                <Phone className="w-5 h-5" />
              </span>
              <input 
                id="whatsapp-input"
                type="text"
                name="whatsapp"
                placeholder="(00) 00000-0000"
                value={formData.whatsapp}
                onChange={handlePhoneChange}
                disabled={loading}
                className={`w-full bg-gray-900 border ${errors.whatsapp ? 'border-red-500/60 focus:border-red-500' : 'border-gray-800 focus:border-amber-500'} focus:outline-none rounded-xl py-3 pl-10 pr-4 text-xs sm:text-sm text-gray-200 transition-colors`}
              />
            </div>
            {errors.whatsapp && <span className="text-[11px] text-red-500 mt-1 block">{errors.whatsapp}</span>}
          </div>
        </div>

        {/* Email Group - Styled full width */}
        <div>
          <label className="text-xs font-semibold text-gray-400 uppercase tracking-widest block mb-1">E-mail</label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-500">
              <Mail className="w-5 h-5" />
            </span>
            <input 
              id="email-input"
              type="email"
              name="email"
              placeholder="seuemail@provedor.com"
              value={formData.email}
              onChange={handleTextChange}
              disabled={loading}
              className={`w-full bg-gray-900 border ${errors.email ? 'border-red-500/60 focus:border-red-500' : 'border-gray-800 focus:border-amber-500'} focus:outline-none rounded-xl py-3 pl-10 pr-4 text-xs sm:text-sm text-gray-200 transition-colors`}
            />
          </div>
          {errors.email && <span className="text-[11px] text-red-500 mt-1 block">{errors.email}</span>}
        </div>

        {/* Double layout: City and State selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-gray-400 uppercase tracking-widest block mb-1">Cidade</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-500">
                <MapPin className="w-5 h-5" />
              </span>
              <input 
                id="city-input"
                type="text"
                name="city"
                placeholder="Nome da sua cidade"
                value={formData.city}
                onChange={handleTextChange}
                disabled={loading}
                className={`w-full bg-gray-900 border ${errors.city ? 'border-red-500/60 focus:border-red-500' : 'border-gray-800 focus:border-amber-500'} focus:outline-none rounded-xl py-3 pl-10 pr-4 text-xs sm:text-sm text-gray-200 transition-colors`}
              />
            </div>
            {errors.city && <span className="text-[11px] text-red-500 mt-1 block">{errors.city}</span>}
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-400 uppercase tracking-widest block mb-1">Estado</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-500">
                <MapPin className="w-5 h-5" />
              </span>
              <select 
                id="state-select"
                name="state"
                value={formData.state}
                onChange={handleTextChange}
                disabled={loading}
                className={`w-full bg-gray-900 border ${errors.state ? 'border-red-500/60 focus:border-red-500' : 'border-gray-800 focus:border-amber-500'} focus:outline-none rounded-xl py-3 pl-10 pr-10 text-xs sm:text-sm text-gray-300 transition-colors appearance-none`}
              >
                <option value="">Selecione o estado...</option>
                {BRAZILIAN_STATES.map(s => (
                  <option key={s.value} value={s.value} className="bg-gray-950 text-gray-200">{s.label}</option>
                ))}
              </select>
              {/* Custom arrow down */}
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-400">
                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
              </div>
            </div>
            {errors.state && <span className="text-[11px] text-red-500 mt-1 block">{errors.state}</span>}
          </div>
        </div>

        {/* Separator before action button */}
        <div className="pt-2 border-t border-gray-900"></div>

        {/* CTA Button */}
        <button 
          id="submit-cadastrar-btn"
          type="submit"
          disabled={loading}
          className="w-full mt-4 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300 hover:from-amber-600 hover:via-amber-500 hover:to-yellow-400 text-black font-extrabold py-3.5 px-6 rounded-xl transition duration-300 shadow-xl shadow-amber-500/10 hover:shadow-amber-500/20 text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Validando e Gerando Cupom...
            </>
          ) : (
            <>
              <CheckCircle className="w-5 h-5 text-black" />
              QUERO PARTICIPAR DO SORTEIO AGORA
            </>
          )}
        </button>
      </form>
    </div>
  );
}
