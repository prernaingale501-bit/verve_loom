import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Clock, XCircle, AlertTriangle, CheckCircle2, Upload } from 'lucide-react';
import { RootState } from '@/store';
import { supabase } from '@/lib/supabase';
import { addToast } from '@/store/slices/uiSlice';

export function VendorStatusPage() {
  const { user, vendor, store } = useSelector((s: RootState) => s.auth);
  const dispatch = useDispatch();
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !vendor || !docFile) return;
    setUploading(true);
    const path = `${user.id}/extra-${Date.now()}-${docFile.name}`;
    const { error } = await supabase.storage.from('vendor-documents').upload(path, docFile);
    if (!error) {
      await supabase.from('vendor_documents').insert({
        vendor_id: vendor.id,
        doc_type: 'additional_verification',
        file_url: path,
        file_name: docFile.name,
      });
      await supabase.from('notifications').insert({
        target_role: 'admin',
        title: 'Vendor Uploaded Additional Document',
        message: `${store?.name ?? 'A vendor'} uploaded ${docFile.name} for review.`,
        type: 'vendor_application',
        link: '/admin/vendors',
      });
      dispatch(addToast({ title: 'Document uploaded for admin review', type: 'success' }));
      setDocFile(null);
    } else {
      dispatch(addToast({ title: error.message, type: 'error' }));
    }
    setUploading(false);
  };

  if (!vendor) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="card-surface p-8">
          <h1 className="font-display text-3xl font-bold text-[#123C3A]">No Vendor Application Found</h1>
          <Link to="/vendor/register" className="btn-primary mt-5">Apply as a Vendor</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <div className="card-surface p-8 text-center space-y-4">
        {vendor.status === 'pending' && (
          <>
            <Clock className="mx-auto h-12 w-12 text-[#D5A56D]" />
            <h1 className="font-display text-3xl font-bold text-[#123C3A]">Application Under Review</h1>
            <p className="text-sm text-[#758B83]">
              Your atelier <strong>{store?.name}</strong> is currently <strong>PENDING</strong> Super Admin approval.
              You cannot access the Vendor Dashboard or publish products until approved.
            </p>
          </>
        )}

        {vendor.status === 'rejected' && (
          <>
            <XCircle className="mx-auto h-12 w-12 text-[#B95D50]" />
            <h1 className="font-display text-3xl font-bold text-[#B95D50]">Application Not Approved</h1>
            <p className="text-sm text-[#202B2A]">
              <strong>Reason:</strong> {vendor.rejection_reason || 'Please contact support for details.'}
            </p>
          </>
        )}

        {vendor.status === 'info_requested' && (
          <>
            <AlertTriangle className="mx-auto h-12 w-12 text-[#D5A56D]" />
            <h1 className="font-display text-3xl font-bold text-[#123C3A]">Additional Information Requested</h1>
            <p className="text-sm text-[#202B2A]">{vendor.admin_notes}</p>
            <form onSubmit={handleUploadDoc} className="mt-4 space-y-3 text-left">
              <input
                type="file"
                required
                onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                className="input-field"
              />
              <button type="submit" disabled={uploading} className="btn-primary w-full">
                <Upload className="h-4 w-4" /> {uploading ? 'Uploading...' : 'Submit Requested Document'}
              </button>
            </form>
          </>
        )}

        {vendor.status === 'suspended' && (
          <>
            <AlertTriangle className="mx-auto h-12 w-12 text-[#B95D50]" />
            <h1 className="font-display text-3xl font-bold text-[#B95D50]">Vendor Account Suspended</h1>
            <p className="text-sm text-[#758B83]">{vendor.admin_notes || 'Please contact marketplace administration.'}</p>
          </>
        )}

        {vendor.status === 'approved' && (
          <>
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#123C3A]" />
            <h1 className="font-display text-3xl font-bold text-[#123C3A]">Your Store is Approved!</h1>
            <Link to="/vendor" className="btn-primary mt-4">Enter Vendor Dashboard</Link>
          </>
        )}
      </div>
    </div>
  );
}
