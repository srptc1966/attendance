import React, { useState, useContext } from 'react';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { AppContext } from '../../context/AppContext';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Trash2, Edit2, UserPlus } from 'lucide-react';
import { DEPARTMENTS, normalizeDeptName } from '../../utils/studentUtils';

const ManageFaculty = () => {
  const { auth, users, addUser, updateUser, deleteUser, showToast } = useContext(AppContext);

  const hodDept = auth.user?.department || 'Mechanical';
  const isAllDepts = hodDept === 'All';
  const defaultDept = isAllDepts ? DEPARTMENTS[0] : normalizeDeptName(hodDept, DEPARTMENTS[0]);

  const emptyForm = {
    id: null,
    name: '',
    email: '',
    username: '',
    password: '',
    department: defaultDept
  };

  const [formData, setFormData] = useState(emptyForm);
  const [isEditing, setIsEditing] = useState(false);

  const deptFaculty = users.filter(u =>
    u.role === 'faculty' &&
    (isAllDepts || normalizeDeptName(u.department) === defaultDept)
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = (formData.email || '').trim().toLowerCase();
    const cleanUsername = (formData.username || (cleanEmail ? cleanEmail.split('@')[0] : '')).trim();
    const cleanPassword = (formData.password || '').trim();

    if (cleanEmail && !cleanEmail.endsWith('@srptc.ac.in')) {
      showToast('College email must end with @srptc.ac.in.', 'error');
      return;
    }

    if (!isEditing && !cleanEmail && (!cleanUsername || !cleanPassword)) {
      showToast('Provide either a @srptc.ac.in email or both Username and Password.', 'error');
      return;
    }

    const payload = {
      name: formData.name.trim(),
      email: cleanEmail || null,
      username: cleanUsername,
      role: 'faculty',
      department: isAllDepts ? formData.department : defaultDept
    };
    if (cleanPassword) payload.password = cleanPassword;
    else if (!isEditing) payload.password = 'google-oauth';

    if (isEditing && formData.id) {
      await updateUser(formData.id, payload);
    } else {
      await addUser(payload);
    }

    setFormData(emptyForm);
    setIsEditing(false);
  };

  const handleEdit = (user) => {
    setFormData({
      id: user.id,
      name: user.name || '',
      email: user.email || '',
      username: user.username || '',
      password: user.password || '',
      department: normalizeDeptName(user.department, defaultDept)
    });
    setIsEditing(true);
  };

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to remove this faculty member?')) {
      deleteUser(id);
    }
  };

  return (
    <PageWrapper title={`Manage Faculty (${isAllDepts ? 'All Departments' : defaultDept})`}>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-indigo-600" />
              {isEditing ? 'Edit Faculty' : 'Add Faculty'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">Faculty Name</label>
                <Input
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  required
                  placeholder="Full Name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">
                  College Gmail (Optional)
                </label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  placeholder="name@srptc.ac.in"
                />
                <p className="text-[11px] text-slate-400 mt-1">If provided, must end with @srptc.ac.in for Google Sign-In.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">Username</label>
                <Input
                  value={formData.username}
                  onChange={e => setFormData({ ...formData, username: e.target.value })}
                  required={!isEditing && !formData.email?.trim()}
                  placeholder={isEditing ? 'Leave blank to keep current password' : 'Required if no College Gmail'}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">Password</label>
                <Input
                  value={formData.password}
                  onChange={e => setFormData({ ...formData, password: e.target.value })}
                  required={!isEditing && !formData.email?.trim()}
                  placeholder={isEditing ? 'Leave blank to keep current password' : 'Required if no College Gmail'}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">Department</label>
                <Select
                  value={isAllDepts ? formData.department : defaultDept}
                  onChange={e => setFormData({ ...formData, department: e.target.value })}
                  disabled={!isAllDepts}
                >
                  {DEPARTMENTS.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <Button type="submit" className="w-full">
                  {isEditing ? 'Update Faculty' : 'Add Faculty'}
                </Button>
                {isEditing && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      setIsEditing(false);
                      setFormData(emptyForm);
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Department Faculty ({deptFaculty.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {deptFaculty.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No faculty members added for this department yet.</p>
            ) : (
              <>
                {/* Mobile Card View */}
                <div className="md:hidden space-y-3">
                  {deptFaculty.map(user => (
                    <div key={user.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="font-bold text-slate-800 text-sm truncate">{user.name}</div>
                        <div className="text-xs text-slate-500">{user.department}</div>
                        {user.email ? (
                          <div className="text-xs text-indigo-600 font-medium truncate">{user.email}</div>
                        ) : (
                          <div className="text-xs text-amber-600 font-medium">No College Gmail assigned</div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => handleEdit(user)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg">
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button onClick={() => handleDelete(user.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block table-responsive">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                      <tr>
                        <th className="px-4 py-3">Name</th>
                        <th className="px-4 py-3">College Gmail</th>
                        <th className="px-4 py-3">Username</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-gray">
                      {deptFaculty.map(user => (
                        <tr key={user.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-medium text-text-primary">{user.name}</td>
                          <td className="px-4 py-3 text-xs">
                            {user.email ? (
                              <span className="text-indigo-600 font-medium">{user.email}</span>
                            ) : (
                              <span className="text-amber-600 italic">Not set</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-text-secondary">{user.username}</td>
                          <td className="px-4 py-3 text-right">
                            <button onClick={() => handleEdit(user)} className="p-1 text-blue-600 hover:bg-blue-50 rounded">
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button onClick={() => handleDelete(user.id)} className="p-1 text-red-600 hover:bg-red-50 rounded ml-2">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </PageWrapper>
  );
};

export default ManageFaculty;
