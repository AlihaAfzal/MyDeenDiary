Add-Type -AssemblyName System.Drawing

$assetRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\assets'))
$green = [System.Drawing.ColorTranslator]::FromHtml('#0D523F')
$gold = [System.Drawing.ColorTranslator]::FromHtml('#E8BE60')
$ivory = [System.Drawing.ColorTranslator]::FromHtml('#F7F5EE')

function New-BookPath([bool]$outer) {
    $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
    if ($outer) {
        $path.AddBezier(179, 378, 155, 407, 136, 451, 115, 483)
        $path.AddBezier(115, 483, 224, 526, 385, 575, 452, 610)
        $path.AddBezier(452, 610, 472, 658, 552, 658, 572, 610)
        $path.AddBezier(572, 610, 639, 575, 800, 526, 909, 483)
        $path.AddBezier(909, 483, 888, 451, 869, 407, 845, 378)
    } else {
        $path.AddBezier(512, 475, 451, 405, 349, 382, 254, 376)
        $path.AddBezier(254, 376, 222, 415, 190, 460, 172, 483)
        $path.AddBezier(172, 483, 294, 502, 432, 550, 512, 606)
        $path.StartFigure()
        $path.AddBezier(512, 475, 573, 405, 675, 382, 770, 376)
        $path.AddBezier(770, 376, 802, 415, 834, 460, 852, 483)
        $path.AddBezier(852, 483, 730, 502, 592, 550, 512, 606)
        $path.StartFigure()
        $path.AddLine(512, 475, 512, 606)
    }
    return $path
}

function Write-BrandPng([string]$filename, [int]$size, [bool]$solidBackground, [bool]$whiteOnly, [float]$scale) {
    $bitmap = [System.Drawing.Bitmap]::new($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.Clear([System.Drawing.Color]::Transparent)
    if ($solidBackground) { $graphics.Clear($green) }
    $ratio = $size / 1024.0
    $graphics.TranslateTransform([float]($size / 2), [float]($size / 2))
    $graphics.ScaleTransform([float]($ratio * $scale), [float]($ratio * $scale))
    $graphics.TranslateTransform(-512, -512)
    $outerPen = [System.Drawing.Pen]::new($ivory, 24)
    $innerPen = [System.Drawing.Pen]::new($(if ($whiteOnly) { $ivory } else { $gold }), 23)
    foreach ($pen in @($outerPen, $innerPen)) {
        $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
        $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
        $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    }
    $outerPath = New-BookPath $true
    $innerPath = New-BookPath $false
    $graphics.DrawPath($outerPen, $outerPath)
    $graphics.DrawPath($innerPen, $innerPath)
    $bitmap.Save((Join-Path $assetRoot $filename), [System.Drawing.Imaging.ImageFormat]::Png)
    $innerPath.Dispose()
    $outerPath.Dispose()
    $innerPen.Dispose()
    $outerPen.Dispose()
    $graphics.Dispose()
    $bitmap.Dispose()
}

Write-BrandPng 'logo.png' 1024 $true $false 1.0
Write-BrandPng 'icon.png' 1024 $true $false 1.0
Write-BrandPng 'play-store-icon.png' 512 $true $false 1.0
Write-BrandPng 'favicon.png' 48 $true $false 1.0
Write-BrandPng 'adaptive-icon-v2.png' 1024 $false $false 0.78
Write-BrandPng 'adaptive-icon.png' 1024 $false $false 0.78
Write-BrandPng 'splash-icon.png' 1024 $false $false 1.0
Write-BrandPng 'notification-icon.png' 256 $false $true 1.0
