package in.narayan.owner;
import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.widget.Toast;
public final class MainActivity extends Activity {
  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse("https://narayan-enterprises-business-os.redbrioche32.chatgpt.site/"));
    open.addCategory(Intent.CATEGORY_BROWSABLE);
    try { startActivity(open); }
    catch (android.content.ActivityNotFoundException e) {
      Toast.makeText(this,"Install a web browser to open Narayan Enterprises",Toast.LENGTH_LONG).show();
    }
    finish();
  }
}