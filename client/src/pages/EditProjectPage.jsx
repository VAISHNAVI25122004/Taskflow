import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { fetchProjectById, updateProject } from '../api/projects.js';
import { getApiErrorMessage } from '../api/axios.js';
import { ProjectForm } from '../components/ProjectForm.jsx';
import { Spinner } from '../components/Spinner.jsx';

export function EditProjectPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await fetchProjectById(projectId);
        if (!active) return;
        if (!data.project?.permissions?.canEdit) {
          setLoadError('You do not have permission to edit this project.');
        } else {
          setProject(data.project);
        }
      } catch (err) {
        if (active) setLoadError(getApiErrorMessage(err, 'Unable to load project.'));
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [projectId]);

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setServerError('');
    try {
      await updateProject(projectId, payload);
      navigate(`/projects/${projectId}`, { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Unable to update project.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner label="Loading project..." />
      </div>
    );
  }

  if (loadError) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-3 text-lg font-semibold text-slate-900">Cannot Edit Project</h1>
          <p className="mt-2 text-sm text-slate-600">{loadError}</p>
          <Link
            to={`/projects/${projectId}`}
            className="mt-5 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Return to Project
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-8">
      <Link
        to={`/projects/${projectId}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Project
      </Link>

      <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Edit Project</h1>
        <p className="mt-1 text-sm text-slate-600">
          Update project details, category, dates, status, or cover image.
        </p>

        <div className="mt-6">
          <ProjectForm
            initialValues={project}
            submitLabel="Save Changes"
            submitting={submitting}
            serverError={serverError}
            onSubmit={handleSubmit}
            onCancel={() => navigate(`/projects/${projectId}`)}
          />
        </div>
      </section>
    </main>
  );
}

export default EditProjectPage;
