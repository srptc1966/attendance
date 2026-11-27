import React, { useState, useContext, useMemo } from 'react';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { AppContext } from '../../context/AppContext';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Input } from '../../components/ui/Input';
import { ArrowRight, GraduationCap, AlertTriangle, CheckCircle2, Search, Download } from 'lucide-react';
import * as XLSX from 'xlsx';
import { DEPARTMENTS, normalizeDeptName } from '../../utils/studentUtils';

const YearPromotion = () => {
  const { students, promoteAcademicYear, showToast } = useContext(AppContext);

  const [department, setDepartment] = useState('All');
  const [thirdYearAction, setThirdYearAction] = useState('alumni'); // 'alumni' | 'delete'
  const [downloadBackup, setDownloadBackup] = useState(true);
  const [excludedIds, setExcludedIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isPromoting, setIsPromoting] = useState(false);
  const [resultSummary, setResultSummary] = useState(null);

  const scopedStudents = useMemo(() => {
    return students.filter(s =>
      (department === 'All' || normalizeDeptName(s.department) === normalizeDeptName(department)) &&
      ['1st Year', '2nd Year', '3rd Year'].includes(s.year)
    );
  }, [students, department]);

  const excludedSet = useMemo(() => new Set(excludedIds), [excludedIds]);

  const previewCounts = useMemo(() => {
    const active = scopedStudents.filter(s => !excludedSet.has(s.id));
    return {
      firstToSecond: active.filter(s => s.year === '1st Year').length,
      secondToThird: active.filter(s => s.year === '2nd Year').length,
      thirdToGrad: active.filter(s => s.year === '3rd Year').length,
      excluded: scopedStudents.filter(s => excludedSet.has(s.id)).length
    };
  }, [scopedStudents, excludedSet]);

  const searchableStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return scopedStudents.slice(0, 30);
    return scopedStudents
      .filter(s => s.name.toLowerCase().includes(q) || String(s.regNo).toLowerCase().includes(q))
      .slice(0, 40);
  }, [scopedStudents, searchQuery]);

  const toggleExclude = (id) => {
    setExcludedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const exportGraduatingBackup = () => {
    const gradStudents = scopedStudents.filter(s => s.year === '3rd Year' && !excludedSet.has(s.id));
    if (gradStudents.length === 0) return;

    const rows = gradStudents.map((s, idx) => ({
      'S.No': idx + 1,
      'Reg No': s.regNo,
      'Name': s.name,
      'Gender': s.gender || '',
      'Department': s.department,
      'Section': s.section,
      'Graduated Year': new Date().getFullYear()
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Graduating_3rd_Year');
    XLSX.writeFile(wb, `Graduating_3rd_Year_Backup_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleRunPromotion = async () => {
    setIsPromoting(true);
    if (downloadBackup && previewCounts.thirdToGrad > 0) {
      exportGraduatingBackup();
    }

    const res = await promoteAcademicYear({
      department,
      thirdYearAction,
      excludedIds
    });

    setIsPromoting(false);
    setShowConfirmModal(false);

    if (res) {
      setResultSummary(res);
      setExcludedIds([]);
    } else {
      showToast('Promotion could not be completed.', 'error');
    }
  };

  const totalToProcess = previewCounts.firstToSecond + previewCounts.secondToThird + previewCounts.thirdToGrad;

  return (
    <PageWrapper title="Academic Year Promotion">
      <div className="max-w-5xl mx-auto space-y-6">

        {resultSummary && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-sm text-emerald-900">
                <p className="font-bold">Academic Year Roll-Over Complete!</p>
                <p className="text-xs mt-0.5">
                  Promoted <strong>{resultSummary.promoted1st}</strong> (1st → 2nd Year),{' '}
                  <strong>{resultSummary.promoted2nd}</strong> (2nd → 3rd Year), and processed{' '}
                  <strong>{resultSummary.graduated3rd}</strong> 3rd-Year students.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setResultSummary(null)}
              className="text-xs font-bold text-emerald-700 hover:underline self-end sm:self-center cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Step 1: Scope & Options */}
        <Card className="shadow-sm border-indigo-100">
          <CardHeader className="bg-gradient-to-r from-indigo-50/70 to-slate-50 border-b border-slate-100">
            <CardTitle className="flex items-center gap-2 text-slate-800">
              <GraduationCap className="w-5 h-5 text-indigo-600" />
              Step 1: Scope &amp; Graduating Batch Options
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Department Scope</label>
                <Select
                  value={department}
                  onChange={e => {
                    setDepartment(e.target.value);
                    setExcludedIds([]);
                  }}
                  className="w-full"
                >
                  <option value="All">All Departments (Full College Roll-Over)</option>
                  {DEPARTMENTS.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">3rd Year (Graduating) Action</label>
                <Select
                  value={thirdYearAction}
                  onChange={e => setThirdYearAction(e.target.value)}
                  className="w-full"
                >
                  <option value="alumni">Move to Alumni (Keep in DB as &quot;Alumni&quot;)</option>
                  <option value="delete">Remove 3rd Year from Active Roster</option>
                </Select>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-slate-700 font-medium cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={downloadBackup}
                onChange={e => setDownloadBackup(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600"
              />
              <Download className="w-4 h-4 text-indigo-600" />
              <span>Automatically download 3rd-Year Excel backup before promoting</span>
            </label>
          </CardContent>
        </Card>

        {/* Step 2: Live Preview Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="border-blue-100 bg-blue-50/40">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase text-blue-700">1st Year <ArrowRight className="w-3 h-3 inline" /> 2nd Year</p>
                <p className="text-2xl font-extrabold text-slate-800 mt-1">{previewCounts.firstToSecond}</p>
              </div>
              <span className="text-xs font-semibold text-blue-700 bg-blue-100 px-2.5 py-1 rounded-full">Students</span>
            </CardContent>
          </Card>

          <Card className="border-indigo-100 bg-indigo-50/40">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase text-indigo-700">2nd Year <ArrowRight className="w-3 h-3 inline" /> 3rd Year</p>
                <p className="text-2xl font-extrabold text-slate-800 mt-1">{previewCounts.secondToThird}</p>
              </div>
              <span className="text-xs font-semibold text-indigo-700 bg-indigo-100 px-2.5 py-1 rounded-full">Students</span>
            </CardContent>
          </Card>

          <Card className="border-amber-100 bg-amber-50/40">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase text-amber-700">
                  3rd Year <ArrowRight className="w-3 h-3 inline" /> {thirdYearAction === 'delete' ? 'Remove' : 'Alumni'}
                </p>
                <p className="text-2xl font-extrabold text-slate-800 mt-1">{previewCounts.thirdToGrad}</p>
              </div>
              <span className="text-xs font-semibold text-amber-700 bg-amber-100 px-2.5 py-1 rounded-full">Graduating</span>
            </CardContent>
          </Card>
        </div>

        {/* Step 3: Exclude Detained / Held-Back Students */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base sm:text-lg">Step 2: Hold Back Detained Students (Optional)</CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                Checked students will stay in their current year. Currently held back: <strong>{previewCounts.excluded}</strong>
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                type="text"
                placeholder="Search reg no or name..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-9 w-full text-sm"
              />
            </div>
          </CardHeader>
          <CardContent>
            <div className="max-h-64 overflow-y-auto custom-scrollbar divide-y divide-slate-100 border border-slate-100 rounded-xl">
              {searchableStudents.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-400">No students match this selection.</p>
              ) : (
                searchableStudents.map(s => {
                  const isExcluded = excludedSet.has(s.id);
                  return (
                    <label
                      key={s.id}
                      className={`flex items-center justify-between p-3 cursor-pointer transition-colors ${
                        isExcluded ? 'bg-amber-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isExcluded}
                          onChange={() => toggleExclude(s.id)}
                          className="w-4 h-4 rounded text-amber-600 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-800 truncate">{s.name}</div>
                          <div className="text-xs text-slate-500 font-mono">
                            {s.regNo} • {s.department} • {s.year} (Sec {s.section})
                          </div>
                        </div>
                      </div>
                      <span className={`shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-full ${
                        isExcluded ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'
                      }`}>
                        {isExcluded ? 'Hold Back' : 'Promote'}
                      </span>
                    </label>
                  );
                })
              )}
            </div>

            <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <div className="text-xs text-slate-500 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Promotion updates student years top-down (3rd → 2nd → 1st) in Supabase.</span>
              </div>
              <Button
                type="button"
                disabled={totalToProcess === 0}
                onClick={() => setShowConfirmModal(true)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 w-full sm:w-auto"
              >
                Run Year Promotion ({totalToProcess})
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center gap-3 text-amber-600">
              <div className="bg-amber-50 p-2 rounded-full">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-800">Confirm Academic Year Roll-Over</h3>
            </div>

            <div className="text-sm text-slate-600 space-y-2 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <div><strong>Scope:</strong> {department === 'All' ? 'All Departments' : department}</div>
              <div><strong>1st → 2nd Year:</strong> {previewCounts.firstToSecond} students</div>
              <div><strong>2nd → 3rd Year:</strong> {previewCounts.secondToThird} students</div>
              <div><strong>3rd Year ({thirdYearAction === 'delete' ? 'Remove' : 'Alumni'}):</strong> {previewCounts.thirdToGrad} students</div>
              <div><strong>Held Back:</strong> {previewCounts.excluded} students</div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                disabled={isPromoting}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRunPromotion}
                disabled={isPromoting}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold text-sm shadow-sm cursor-pointer disabled:opacity-60"
              >
                {isPromoting ? 'Promoting...' : 'Confirm & Promote'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default YearPromotion;
