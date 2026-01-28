import { useState, useEffect, useMemo, useCallback } from 'react';
import api from '../utils/api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

function Dashboard({ user }) {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');


    const fetchDashboardData = useCallback(async () => {
        if (!user) return;
        
        try {
            const endpoint = user.role === 'manager' ? '/dashboard/stats' : '/dashboard/employee';
            const response = await api.get(endpoint);
            
            if (response.data.success) {
                setStats(response.data.data);
                setError('');
            } else {
                setError(response.data.message || 'Failed to load dashboard data');
            }
        } catch (err) {
            const errorMessage = err.response?.data?.message || err.message || 'Failed to load dashboard';
            setError(errorMessage);
            setStats(null);
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        if (user && user.id) {
            fetchDashboardData();
        }
    }, [user, fetchDashboardData]);

    // Prepare chart data - MUST be called unconditionally (React Rules of Hooks)
    const chartData = useMemo(() => {
        if (!stats?.today_checkins || stats.today_checkins.length === 0) {
            return [];
        }

        // Group check-ins by employee
        const employeeCheckins = {};
        stats.today_checkins.forEach(checkin => {
            const name = checkin.employee_name;
            if (!employeeCheckins[name]) {
                employeeCheckins[name] = { name, checkins: 0, active: 0, completed: 0 };
            }
            employeeCheckins[name].checkins++;
            if (checkin.status === 'checked_in') {
                employeeCheckins[name].active++;
            } else {
                employeeCheckins[name].completed++;
            }
        });

        return Object.values(employeeCheckins);
    }, [stats?.today_checkins]);

    // Prepare client distribution data for pie chart
    const clientDistribution = useMemo(() => {
        if (!stats?.today_checkins || stats.today_checkins.length === 0) {
            return [];
        }

        const clientCounts = {};
        stats.today_checkins.forEach(checkin => {
            const clientName = checkin.client_name;
            clientCounts[clientName] = (clientCounts[clientName] || 0) + 1;
        });

        return Object.entries(clientCounts).map(([name, value]) => ({
            name: name.length > 15 ? name.substring(0, 15) + '...' : name,
            value
        }));
    }, [stats?.today_checkins]);

    const COLORS = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ef4444', '#06b6d4'];

    if (!user) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="text-gray-500">Loading user data...</div>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }
    if (error) {
        return (
            <div>
                <h2 className="text-2xl font-bold mb-6">Manager Dashboard</h2>
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
                    <p className="font-semibold">Error loading dashboard:</p>
                    <p>{error}</p>
                </div>
            </div>
        );
    }

    // Manager Dashboard
    if (user.role === 'manager') {
        if (!stats) {
            return (
                <div>
                    <h2 className="text-2xl font-bold mb-6">Manager Dashboard</h2>
                    <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded">
                        No data available. Please check if the backend is running and try refreshing.
                    </div>
                </div>
            );
        }
        
        return (
            <div>
                <h2 className="text-2xl font-bold mb-6">Manager Dashboard</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    <div className="bg-white p-6 rounded-lg shadow">
                        <h3 className="text-gray-500 text-sm">Team Size</h3>
                        <p className="text-3xl font-bold text-blue-600">{stats?.team_size ?? 0}</p>
                    </div>
                    <div className="bg-white p-6 rounded-lg shadow">
                        <h3 className="text-gray-500 text-sm">Active Check-ins</h3>
                        <p className="text-3xl font-bold text-green-600">{stats?.active_checkins ?? 0}</p>
                    </div>
                    <div className="bg-white p-6 rounded-lg shadow">
                        <h3 className="text-gray-500 text-sm">Today's Visits</h3>
                        <p className="text-3xl font-bold text-purple-600">{stats?.today_checkins?.length ?? 0}</p>
                    </div>
                </div>

                {/* Charts Section */}
                {chartData.length > 0 && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                        {/* Bar Chart - Check-ins by Employee */}
                        <div className="bg-white rounded-lg shadow p-6">
                            <h3 className="text-lg font-semibold mb-4">Check-ins by Employee (Today)</h3>
                            <ResponsiveContainer width="100%" height={300}>
                                <BarChart data={chartData}>
                                    <CartesianGrid strokeDasharray="3 3" />
                                    <XAxis 
                                        dataKey="name" 
                                        angle={-45}
                                        textAnchor="end"
                                        height={80}
                                        fontSize={12}
                                    />
                                    <YAxis />
                                    <Tooltip />
                                    <Legend />
                                    <Bar dataKey="checkins" fill="#3b82f6" name="Total Check-ins" />
                                    <Bar dataKey="active" fill="#10b981" name="Active" />
                                    <Bar dataKey="completed" fill="#8b5cf6" name="Completed" />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>

                        {/* Pie Chart - Client Distribution */}
                        {clientDistribution.length > 0 && (
                            <div className="bg-white rounded-lg shadow p-6">
                                <h3 className="text-lg font-semibold mb-4">Client Visits Distribution (Today)</h3>
                                <ResponsiveContainer width="100%" height={300}>
                                    <PieChart>
                                        <Pie
                                            data={clientDistribution}
                                            cx="50%"
                                            cy="50%"
                                            labelLine={false}
                                            label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                                            outerRadius={80}
                                            fill="#8884d8"
                                            dataKey="value"
                                        >
                                            {clientDistribution.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>
                )}

                <div className="bg-white rounded-lg shadow">
                    <h3 className="text-lg font-semibold p-4 border-b">Today's Activity</h3>
                    <div className="p-4">
                        {stats?.today_checkins?.length > 0 ? (
                            <table className="w-full">
                                <thead>
                                    <tr className="text-left text-gray-500 text-sm">
                                        <th className="pb-3">Employee</th>
                                        <th className="pb-3">Client</th>
                                        <th className="pb-3">Check-in Time</th>
                                        <th className="pb-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {stats.today_checkins.map((checkin) => (
                                        <tr key={checkin.id} className="border-t">
                                            <td className="py-3">{checkin.employee_name}</td>
                                            <td className="py-3">{checkin.client_name}</td>
                                            <td className="py-3">
                                                {new Date(checkin.checkin_time).toLocaleTimeString()}
                                            </td>
                                            <td className="py-3">
                                                <span className={`px-2 py-1 rounded text-xs ${
                                                    checkin.status === 'checked_in' 
                                                        ? 'bg-green-100 text-green-800' 
                                                        : 'bg-gray-100 text-gray-800'
                                                }`}>
                                                    {checkin.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <p className="text-gray-500">No check-ins today</p>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    // Employee Dashboard
    return (
        <div>
            <h2 className="text-2xl font-bold mb-6">My Dashboard</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="bg-white p-6 rounded-lg shadow">
                    <h3 className="text-gray-500 text-sm">Assigned Clients</h3>
                    <p className="text-3xl font-bold text-blue-600">{stats?.assigned_clients?.length || 0}</p>
                </div>
                <div className="bg-white p-6 rounded-lg shadow">
                    <h3 className="text-gray-500 text-sm">This Week's Visits</h3>
                    <p className="text-3xl font-bold text-green-600">{stats?.week_stats?.total_checkins || 0}</p>
                </div>
                <div className="bg-white p-6 rounded-lg shadow">
                    <h3 className="text-gray-500 text-sm">Today's Check-ins</h3>
                    <p className="text-3xl font-bold text-purple-600">{stats?.today_checkins?.length || 0}</p>
                </div>
            </div>

            <div className="bg-white rounded-lg shadow">
                <h3 className="text-lg font-semibold p-4 border-b">My Clients</h3>
                <div className="p-4">
                    {stats?.assigned_clients?.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {stats.assigned_clients.map((client) => (
                                <div key={client.id} className="border rounded-lg p-4">
                                    <h4 className="font-semibold">{client.name}</h4>
                                    <p className="text-sm text-gray-500">{client.address}</p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-500">No clients assigned</p>
                    )}
                </div>
            </div>
        </div>
    );
}

export default Dashboard;
