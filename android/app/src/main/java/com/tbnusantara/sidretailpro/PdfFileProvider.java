package com.tbnusantara.sidretailpro;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;

public final class PdfFileProvider extends ContentProvider {
    private static final String PATH_SEGMENT = "pdf";

    static Uri uriForFile(Context context, File file) throws IOException {
        File canonical = file.getCanonicalFile();
        File root = pdfDirectory(context).getCanonicalFile();
        if (!canonical.getParentFile().equals(root) || !canonical.isFile()) {
            throw new IOException("PDF path is outside the app download folder.");
        }
        return new Uri.Builder()
                .scheme("content")
                .authority(context.getPackageName() + ".pdfprovider")
                .appendPath(PATH_SEGMENT)
                .appendPath(canonical.getName())
                .build();
    }

    private static File pdfDirectory(Context context) {
        File directory = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (directory == null) {
            directory = new File(context.getFilesDir(), "downloads");
        }
        return directory;
    }

    private File resolve(Uri uri) throws FileNotFoundException {
        if (uri == null || uri.getPathSegments().size() != 2 ||
                !PATH_SEGMENT.equals(uri.getPathSegments().get(0))) {
            throw new FileNotFoundException("Invalid PDF content URI.");
        }

        String name = uri.getLastPathSegment();
        if (name == null || name.contains("/") || name.contains("\\") || !name.toLowerCase().endsWith(".pdf")) {
            throw new FileNotFoundException("Invalid PDF name.");
        }

        try {
            File root = pdfDirectory(requireContext()).getCanonicalFile();
            File file = new File(root, name).getCanonicalFile();
            if (!root.equals(file.getParentFile()) || !file.isFile()) {
                throw new FileNotFoundException("PDF does not exist.");
            }
            return file;
        } catch (IOException error) {
            FileNotFoundException notFound = new FileNotFoundException("Could not resolve PDF file.");
            notFound.initCause(error);
            throw notFound;
        }
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public String getType(Uri uri) {
        return "application/pdf";
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] selectionArgs, String sortOrder) {
        try {
            File file = resolve(uri);
            String[] columns = projection == null
                    ? new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}
                    : projection;
            MatrixCursor cursor = new MatrixCursor(columns, 1);
            Object[] values = new Object[columns.length];
            for (int i = 0; i < columns.length; i++) {
                if (OpenableColumns.DISPLAY_NAME.equals(columns[i])) values[i] = file.getName();
                if (OpenableColumns.SIZE.equals(columns[i])) values[i] = file.length();
            }
            cursor.addRow(values);
            return cursor;
        } catch (FileNotFoundException error) {
            return null;
        }
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!"r".equals(mode)) throw new FileNotFoundException("PDF is read-only.");
        return ParcelFileDescriptor.open(resolve(uri), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        throw new UnsupportedOperationException("Read-only provider");
    }

    @Override
    public int delete(Uri uri, String selection, String[] selectionArgs) {
        throw new UnsupportedOperationException("Read-only provider");
    }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) {
        throw new UnsupportedOperationException("Read-only provider");
    }

    private Context requireContext() throws FileNotFoundException {
        Context context = getContext();
        if (context == null) throw new FileNotFoundException("Provider is not attached.");
        return context;
    }
}
