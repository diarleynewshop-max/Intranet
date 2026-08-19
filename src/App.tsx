import { useState, useEffect } from 'react';
import { supabase, type Employee } from '@/lib/supabase';
import { Sidebar } from '@/components/Sidebar';
import { Dashboard } from '@/components/Dashboard';
import { Announcements } from '@/components/Announcements';
import { Calendar } from '@/components/Calendar';
import { Forms } from '@/components/Forms';
import { Spreadsheets } from '@/components/Spreadsheets';
import { Chat } from '@/components/Chat';
import { Employees } from '@/components/Employees';
import { Companies } from '@/components/Companies';
import { SignatureManager } from '@/components/SignatureManager';

export type View = 'dashboard' | 'announcements' | 'calendar' | 'forms' | 'spreadsheets' | 'chat' | 'employees' | 'companies' | 'profile';

function App() {
  const [view, setView] = useState<View>('dashboard');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [currentEmployee, setCurrentEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: empData } = await supabase
        .from('employees')
        .select('*')
        .order('name');
      if (empData) {
        setEmployees(empData as Employee[]);
        // Use the first admin as the "current user" (no login screen for now)
        const admin = empData.find((e: Employee) => e.role === 'admin');
        setCurrentEmployee((admin || empData[0] || null) as Employee | null);
      }
      setLoading(false);
    })();
  }, []);

  const refreshEmployees = async () => {
    const { data } = await supabase.from('employees').select('*').order('name');
    if (data) setEmployees(data as Employee[]);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-500 text-sm">Carregando intranet...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar view={view} setView={setView} currentEmployee={currentEmployee} />
      <main className="flex-1 lg:ml-72 min-h-screen">
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
          {view === 'dashboard' && <Dashboard employees={employees} setView={setView} />}
          {view === 'announcements' && <Announcements currentEmployee={currentEmployee} />}
          {view === 'calendar' && <Calendar currentEmployee={currentEmployee} employees={employees} />}
          {view === 'forms' && <Forms currentEmployee={currentEmployee} />}
          {view === 'spreadsheets' && <Spreadsheets currentEmployee={currentEmployee} />}
          {view === 'chat' && <Chat currentEmployee={currentEmployee} employees={employees} />}
          {view === 'employees' && <Employees employees={employees} onRefresh={refreshEmployees} />}
          {view === 'companies' && <Companies employees={employees} onRefresh={refreshEmployees} />}
          {view === 'profile' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-800">Meu Perfil</h1>
                <p className="text-slate-500 mt-1">Gerencie suas informações e assinatura.</p>
              </div>
              {currentEmployee && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white font-semibold text-xl shrink-0">
                      {currentEmployee.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h2 className="font-semibold text-slate-800 text-lg">{currentEmployee.name}</h2>
                      <p className="text-sm text-slate-400">{currentEmployee.email}</p>
                      <p className="text-sm text-slate-400">{currentEmployee.position || currentEmployee.department}</p>
                    </div>
                  </div>
                </div>
              )}
              <SignatureManager currentEmployee={currentEmployee} />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
