
import React, { useEffect, useState } from 'react';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';

import { request, money, say } from '../services/api';

export default function ProjectSalesComparison() {

  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState('ALL');
  const [loading, setLoading] = useState(true);

  async function loadData() {
    setLoading(true);

    try {
      const response = await request('/dashboard');

      const rows = (response.projectSales || [])
        .map(project => ({
          projectName: project.projectName,
          sales: Number(project.totalSales || 0),
          collected: Number(project.totalCollected || 0),
          pending: Number(project.pendingBalance || 0)
        }))
        .sort((a, b) => b.sales - a.sales);

      setProjects(rows);

    } catch (error) {
      say(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const visibleProjects = selectedProject === 'ALL'
    ? projects
    : projects.filter(project => project.projectName === selectedProject);

  const formatAxis = value => {
    const amount = Number(value || 0);

    if (amount >= 10000000) {
      return `₹${(amount / 10000000).toFixed(1)} Cr`;
    }

    if (amount >= 100000) {
      return `₹${(amount / 100000).toFixed(1)} L`;
    }

    return `₹${amount.toLocaleString('en-IN')}`;
  };

  return (

    <div className="panel project-sales-chart">

      <div className="section-head">

        <div>
          <h3>Compare Sales Across Projects</h3>

          <p>
            Total sales versus amount collected for each project
          </p>
        </div>

        <div className="chart-controls">
          <select
            aria-label="Select project"
            value={selectedProject}
            onChange={event => setSelectedProject(event.target.value)}
          >
            <option value="ALL">All projects</option>
            {projects.map(project => (
              <option key={project.projectName} value={project.projectName}>{project.projectName}</option>
            ))}
          </select>
          <button
            type="button"
            className="secondary"
            onClick={loadData}
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>

      </div>

      {loading ? (

        <div className="empty">
          Loading project sales...
        </div>

      ) : projects.length === 0 ? (

        <div className="empty">
          No project sales data available.
        </div>

      ) : (

        <div style={{ width: '100%', height: 380 }}>

          <ResponsiveContainer width="100%" height="100%">

            <BarChart
              data={visibleProjects}
              margin={{
                top: 20,
                right: 20,
                left: 15,
                bottom: 35
              }}
              barGap={8}
              barCategoryGap="25%"
            >

              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
              />

              <XAxis
                dataKey="projectName"
                interval={0}
                angle={-15}
                textAnchor="end"
                height={65}
                tick={{ fontSize: 11 }}
              />

              <YAxis
                tickFormatter={formatAxis}
                width={85}
                tick={{ fontSize: 11 }}
              />

              <Tooltip
                formatter={(value, name) => [
                  money(value),
                  name
                ]}
                labelFormatter={label => `Project: ${label}`}
                cursor={{ fill: '#f1f5f9' }}
              />

              <Legend
                verticalAlign="top"
                height={40}
              />

              <Bar
                dataKey="sales"
                name="Total Sales"
                fill="#2563eb"
                radius={[5, 5, 0, 0]}
                maxBarSize={45}
              />

              <Bar
                dataKey="collected"
                name="Amount Collected"
                fill="#38bdf8"
                radius={[5, 5, 0, 0]}
                maxBarSize={45}
              />
              <Bar
                dataKey="pending"
                name="Pending Balance"
                fill="#d69a2d"
                radius={[5, 5, 0, 0]}
                maxBarSize={45}
              />

            </BarChart>

          </ResponsiveContainer>

        </div>

      )}

    </div>
  );
}
