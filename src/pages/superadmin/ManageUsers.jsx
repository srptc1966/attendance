import React, { useState, useContext } from 'react';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { AppContext } from '../../context/AppContext';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Trash2, Edit2 } from 'lucide-react';

const emptyUserForm = {
  id: null,
  name: '',
  department: 'Mechanical',
  username: '',
  email: '',
  password: '',
  role: 'faculty'
};

const ManageUsers = () => {
  const { users, addUser, updateUser, deleteUser, showToast } = useContext(AppContext);
  const [formData, setFormData] = useState(emptyUserForm);
  const [isEditing, setIsEditing] = useState(false);

  const departments = [
    'Mechanical',
    'Automobile',
    'Civil',
    'Electrical and Electronic',
    'Electronics and Communication',
    'Computer',
    'Communication and Computer Networking',
    'All'
  ];
  const roles = ['faculty', 'hod', 'admin'];
  const isGoogleRole = formData.role === 'faculty' || formData.role === 'hod';

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanEmail = (formData.email || '').trim().toLowerCase();
    const cleanUsername = (formData.username || (cleanEmail ? cleanEmail.split('@')[0] : '')).trim();
    const cleanPassword = (formData.password || '').trim();

    if (isGoogleRole && cleanEmail && !cleanEmail.endsWith('@srptc.ac.in')) {
      showToast('College email must end with @srptc.ac.in.', 'error');
      return;
    }

    if (isGoogleRole && !isEditing && !cleanEmail && (!cleanUsername || !cleanPassword)) {
      showToast('Provide either a @srptc.ac.in email or both Username and Password.', 'error');
      return;
    }

    const payload = {
      ...formData,
      email: cleanEmail || null,
      username: cleanUsername
    };
    if (cleanPassword) payload.password = cleanPassword;
    else if (!isEditing && isGoogleRole) payload.password = 'google-oauth';
    else delete payload.password;

    if (isEditing) {
      updateUser(formData.id, payload);
      showToast('User updated successfully');
    } else {
      addUser(payload);
      showToast('User added successfully');
    }
    setFormData(emptyUserForm);
    setIsEditing(false);
  };

  const handleEdit = (user) => {
    setFormData({ ...emptyUserForm, ...user, email: user.email || '' });
    setIsEditing(true);
  };

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this user?')) {
      deleteUser(id);
      showToast('User deleted successfully', 'success');
    }
  };

  const directoryUsers = users.filter(u => u.role !== 'superadmin');

  return (
    <PageWrapper title="Manage Users">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>{isEditing ? 'Edit User' : 'Create New User'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">Name</label>
                <Input value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} required placeholder="Full Name" />
              </div>
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">Role</label>
                <Select value={formData.role} onChange={e => setFormData({ ...formData, role: e.target.value })}>
                  {roles.map(r => <option key={r} value={r}>{r.toUpperCase()}</option>)}
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">Department</label>
                <Select value={formData.department} onChange={e => setFormData({ ...formData, department: e.target.value })}>
                  {departments.map(d => <option key={d} value={d}>{d}</option>)}
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">
                  College Gmail (Optional)
                </label>
                <Input
                  type="email"
                  value={formData.email || ''}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  placeholder="name@srptc.ac.in"
                />
                {isGoogleRole && (
                  <p className="text-[11px] text-slate-400 mt-1">If provided, must end with @srptc.ac.in for Google Sign-In.</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">Username</label>
                <Input
                  value={formData.username}
                  onChange={e => setFormData({ ...formData, username: e.target.value })}
                  required={!isGoogleRole || !formData.email?.trim()}
                  placeholder="Username"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">Password</label>
                <Input
                  value={formData.password}
                  onChange={e => setFormData({ ...formData, password: e.target.value })}
                  required={!isEditing && (!isGoogleRole || !formData.email?.trim())}
                  placeholder={isEditing ? 'Leave blank to keep current password' : (isGoogleRole ? 'Required if no College Gmail' : 'Password')}
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <Button type="submit" className="w-full">{isEditing ? 'Update User' : 'Add User'}</Button>
                {isEditing && (
                  <Button type="button" variant="outline" className="w-full" onClick={() => { setIsEditing(false); setFormData(emptyUserForm); }}>
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>User Directory</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Mobile Card View */}
            <div className="md:hidden space-y-3">
              {directoryUsers.map(user => (
                <div key={user.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="font-bold text-slate-800 text-sm truncate">{user.name}</div>
                    <div className="text-xs text-slate-500 uppercase font-semibold">{user.role} • {user.department}</div>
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
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Dept</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-gray">
                  {directoryUsers.map(user => (
                    <tr key={user.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-text-primary">{user.name}</td>
                      <td className="px-4 py-3 text-slate-600 text-xs">
                        {user.email ? (
                          <span className="text-indigo-600 font-medium">{user.email}</span>
                        ) : (
                          <span className="text-amber-600 italic">Not set</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-text-secondary uppercase">{user.role}</td>
                      <td className="px-4 py-3 text-text-secondary">{user.department}</td>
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
          </CardContent>
        </Card>
      </div>
    </PageWrapper>
  );
};

export default ManageUsers;
