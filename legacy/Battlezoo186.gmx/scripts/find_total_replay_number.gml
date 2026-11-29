
var i = 0
var replay_read = file_text_open_read(working_directory + "\replay" + string(i) + ".txt");

while replay_read != -1
{
file_text_close(replay_read)
i += 1;
replay_read = file_text_open_read(working_directory + "\replay" + string(i) + ".txt");
}
//file_text_close(replay_read)
var total_replays = i-1;

//var str = "select replay number. (0 - " + string(total_replays) + " )"

//var replay_num = get_string(str, "0");

return total_replays