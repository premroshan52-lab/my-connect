<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $title }}</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #151922; }
        h1 { font-size: 16px; color: #6558E8; margin-bottom: 4px; }
        p { color: #626979; font-size: 10px; margin-top: 0; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #E3E6EE; padding: 6px 8px; text-align: left; }
        th { background-color: #F5F6FA; font-weight: bold; }
    </style>
</head>
<body>
    <h1>MY CONNECT — {{ $title }}</h1>
    <p>Generated UTC: {{ $generatedAt }}</p>
    <table>
        <thead>
            <tr>
                @foreach($headings as $h)
                    <th>{{ $h }}</th>
                @endforeach
            </tr>
        </thead>
        <tbody>
            @foreach($rows as $row)
                <tr>
                    @foreach($row as $cell)
                        <td>{{ $cell }}</td>
                    @endforeach
                </tr>
            @endforeach
        </tbody>
    </table>
</body>
</html>
