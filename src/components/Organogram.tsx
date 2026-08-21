import React, { useState, useMemo } from 'react';
import {
  Users,
  Building,
  Briefcase,
  Search,
  ChevronDown,
  ChevronRight,
  Mail,
  MessageSquare,
  Shield,
  Layers,
  Sparkles,
} from 'lucide-react';
import { type Employee, type Company, roleLabels, roleColors } from '@/lib/supabase';

interface OrganogramProps {
  employees: Employee[];
  companies: Company[];
  onStartChat?: (emp: Employee) => void;
}

export function Organogram({ employees, companies, onStartChat }: OrganogramProps) {
  const [selectedDept, setSelectedDept] = useState<string>('todos');
  const [selectedCompany, setSelectedCompany] = useState<string>('todos');
  const [search, setSearch] = useState('');

  // Extract unique departments
  const departments = useMemo(() => {
    const set = new Set(employees.map((e) => e.department).filter(Boolean));
    return Array.from(set).sort();
  }, [employees]);

  // Group employees by hierarchy: Admin/Diretoria -> Gerente -> Supervisor -> Operador/Funcionário
  const filteredEmployees = useMemo(() => {
    return employees.filter((e) => {
      const matchesSearch =
        e.name.toLowerCase().includes(search.toLowerCase()) ||
        e.email.toLowerCase().includes(search.toLowerCase()) ||
        (e.position && e.position.toLowerCase().includes(search.toLowerCase()));

      const matchesDept = selectedDept === 'todos' || e.department === selectedDept;
      const matchesComp = selectedCompany === 'todos' || e.company_id === selectedCompany;

      return matchesSearch && matchesDept && matchesComp;
    });
  }, [employees, search, selectedDept, selectedCompany]);

  const leadership = filteredEmployees.filter((e) => e.role === 'admin');
  const managers = filteredEmployees.filter((e) => e.role === 'gerente');
  const supervisors = filteredEmployees.filter((e) => e.role === 'supervisor');
  const staff = filteredEmployees.filter((e) => e.role === 'operador' || e.role === 'funcionario');

  return (
    <div className="space-y-6">
      {/* Search & Filters */}
      <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar colaborador no organograma por nome, cargo ou e-mail..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap w-full md:w-auto">
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-blue-500"
          >
            <option value="todos">Todos os Departamentos</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={selectedCompany}
            onChange={(e) => setSelectedCompany(e.target.value)}
            className="px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-blue-500"
          >
            <option value="todos">Todas as Lojas / Empresas</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Organogram Structure Levels */}
      <div className="space-y-8">
        {/* Nível 1: Diretoria Executiva */}
        {leadership.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-red-400">
                Diretoria & Presidência ({leadership.length})
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {leadership.map((emp) => (
                <EmployeeCard key={emp.id} employee={emp} onStartChat={onStartChat} />
              ))}
            </div>
          </div>
        )}

        {/* Nível 2: Gerências */}
        {managers.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-blue-400">
                Gerências Corporativas ({managers.length})
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {managers.map((emp) => (
                <EmployeeCard key={emp.id} employee={emp} onStartChat={onStartChat} />
              ))}
            </div>
          </div>
        )}

        {/* Nível 3: Supervisores & Coordenação */}
        {supervisors.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-400">
                Supervisão & Coordenação ({supervisors.length})
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {supervisors.map((emp) => (
                <EmployeeCard key={emp.id} employee={emp} onStartChat={onStartChat} />
              ))}
            </div>
          </div>
        )}

        {/* Nível 4: Especialistas, Analistas e Operação */}
        {staff.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                Especialistas, Analistas & Operação ({staff.length})
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {staff.map((emp) => (
                <EmployeeCard key={emp.id} employee={emp} onStartChat={onStartChat} compact />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function EmployeeCard({
  employee,
  onStartChat,
  compact = false,
}: {
  employee: Employee;
  onStartChat?: (emp: Employee) => void;
  compact?: boolean;
}) {
  return (
    <div className="bg-[#0b1428] border border-[#172545] hover:border-blue-500/40 rounded-2xl p-4 transition-all shadow-lg hover:shadow-blue-900/10 space-y-3">
      <div className="flex items-center gap-3">
        {employee.avatar_url ? (
          <img
            src={employee.avatar_url}
            alt={employee.name}
            className="w-12 h-12 rounded-full object-cover border-2 border-[#1e2d54] shrink-0"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-bold text-lg shrink-0">
            {employee.name.charAt(0).toUpperCase()}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-bold text-white truncate">{employee.name}</h4>
          <p className="text-xs text-blue-400 truncate font-medium">{employee.position || employee.department}</p>
          <div className="flex items-center gap-2 mt-1">
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                roleColors[employee.role] || 'border-slate-700 text-slate-400'
              }`}
            >
              {roleLabels[employee.role] || employee.role}
            </span>
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-[#172545] flex items-center justify-between text-xs text-slate-400">
        <span className="truncate">{employee.department}</span>
        {onStartChat && (
          <button
            onClick={() => onStartChat(employee)}
            className="p-1.5 hover:bg-[#121f3f] text-slate-300 hover:text-blue-400 rounded-lg transition-colors"
            title="Conversar no Chat"
          >
            <MessageSquare className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
