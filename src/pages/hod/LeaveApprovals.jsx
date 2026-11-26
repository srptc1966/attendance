import React, { useContext, useMemo } from 'react';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { AppContext } from '../../context/AppContext';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { CalendarRange, Check, X, Clock, UserCheck } from 'lucide-react';

const LeaveApprovals = () => {
  const { auth, leaveRequests, approveLeaveRequest, rejectLeaveRequest } = useContext(AppContext);

  const hodDept = auth.user?.department;

  // Filter requests for the HOD's department
  const deptRequests = useMemo(() => {
    let reqs = leaveRequests;
    if (hodDept !== 'All') {
      reqs = reqs.filter(r => r.department === hodDept);
    }
    return reqs.sort((a, b) => new Date(b.submittedAt || b.created_at) - new Date(a.submittedAt || a.created_at));
  }, [leaveRequests, hodDept]);

  const pendingRequests = deptRequests.filter(r => r.status === 'Pending Approval');
  const pastRequests = deptRequests.filter(r => r.status !== 'Pending Approval');

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Approved':
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 flex items-center gap-1 w-max"><Check className="w-3 h-3"/> Approved</span>;
      case 'Rejected':
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-700 flex items-center gap-1 w-max"><X className="w-3 h-3"/> Rejected</span>;
      default:
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 flex items-center gap-1 w-max"><Clock className="w-3 h-3"/> Pending</span>;
    }
  };

  const RequestCard = ({ req, isPending }) => (
    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-bold text-slate-800 text-lg">{req.studentName}</h3>
            <span className={`px-2 py-0.5 rounded text-xs font-bold ${req.type === 'OD' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
              {req.type}
            </span>
            {!isPending && getStatusBadge(req.status)}
          </div>
          <p className="text-sm text-slate-500 font-medium mb-3">
            {req.studentRegNo} • {req.year} • Sec {req.section}
          </p>
          <div className="space-y-2 text-sm text-slate-600">
            <div className="flex items-center gap-2">
              <span className="font-semibold w-16">Date:</span> 
              <span className="text-slate-800">{new Date(req.date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="font-semibold w-16">Reason:</span> 
              <span className="flex-1 bg-slate-50 p-2 rounded-lg italic">{req.reason}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400 mt-2">
              <UserCheck className="w-4 h-4" /> Submitted by {req.submittedBy}
            </div>
          </div>
        </div>

        {isPending && (
          <div className="flex sm:flex-col gap-2 justify-end sm:justify-start min-w-[120px]">
            <Button 
              onClick={() => approveLeaveRequest(req.id)}
              className="bg-emerald-500 hover:bg-emerald-600 text-white flex-1"
            >
              Approve
            </Button>
            <Button 
              onClick={() => rejectLeaveRequest(req.id)}
              variant="outline" 
              className="border-rose-200 text-rose-600 hover:bg-rose-50 flex-1"
            >
              Reject
            </Button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <PageWrapper title="OD/ML Approvals">
      <div className="space-y-8">
        
        {/* Pending Requests */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-500" /> 
              Pending Approvals ({pendingRequests.length})
            </h2>
          </div>
          
          {pendingRequests.length === 0 ? (
            <Card className="bg-slate-50 border-dashed border-2">
              <CardContent className="p-12 text-center text-slate-500 flex flex-col items-center">
                <Check className="w-12 h-12 text-emerald-400 mb-3 opacity-50" />
                <p className="font-medium text-lg">All caught up!</p>
                <p className="text-sm mt-1">No pending leave or OD requests for your department.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {pendingRequests.map(req => (
                <RequestCard key={req.id} req={req} isPending={true} />
              ))}
            </div>
          )}
        </section>

        {/* Past Requests */}
        <section>
          <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
            <CalendarRange className="w-5 h-5 text-indigo-500" /> 
            Recent History
          </h2>
          
          <Card>
            <CardContent className="p-0">
              {pastRequests.length === 0 ? (
                <div className="p-8 text-center text-slate-500">No past requests found.</div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto custom-scrollbar p-2">
                  {pastRequests.slice(0, 50).map(req => (
                    <div key={req.id} className="p-4 hover:bg-slate-50 transition-colors">
                      <RequestCard req={req} isPending={false} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

      </div>
    </PageWrapper>
  );
};

export default LeaveApprovals;
