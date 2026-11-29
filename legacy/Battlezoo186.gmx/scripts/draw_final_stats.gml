m = argument0
wf = global.gui_w;
hf = global.gui_h;

with m
{
    
    var x1p1 = (final_x_start);
    var x1p2 = (1920 - final_x_start - final_w);
    var y1 = final_y_start * hf;
    var y2 = (final_y_start + final_y_space);
    var y3 = (final_y_start + final_y_space * 2);
    var y4 = (final_y_start + final_y_space * 3);
        
    draw_set_font(font_small);
    draw_set_halign(fa_left);
    
    var list_name1 = "supply" 
    var list_name2 = "usage"
     
    var text = "supply & usage"
      
    draw_text(x1p1,y1-text_h,text);
    draw_text(x1p2,y1-text_h,text);
           
    graph1 = ds_map_find_value(ds_map_find_value(game_stats,"player_1"),list_name1)
    graph2 = ds_map_find_value(ds_map_find_value(game_stats,"player_1"),list_name2)
    
    draw_graph_from_2_lists(x1p1,y1,final_w,final_h,graph1,graph2);
    
    graph1 = ds_map_find_value(ds_map_find_value(game_stats,"player_2"),list_name1)
    graph2 = ds_map_find_value(ds_map_find_value(game_stats,"player_2"),list_name2)
    
    draw_graph_from_2_lists(x1p2,y1,final_w,final_h,graph1,graph2);
    
    var list_name = "buildings" 
        
    draw_text(x1p1,y2-text_h,list_name);
    draw_text(x1p2,y2-text_h,list_name);
           
    graph = ds_map_find_value(ds_map_find_value(game_stats,"player_1"),list_name)
    
    draw_graph_from_list(x1p1,y2,final_w,final_h,graph);
    
    graph = ds_map_find_value(ds_map_find_value(game_stats,"player_2"),list_name)
    
    draw_graph_from_list(x1p2,y2,final_w,final_h,graph);
    
    var list_name = "ships" 
        
    draw_text(x1p1,y3-text_h,list_name);
    draw_text(x1p2,y3-text_h,list_name);
           
    graph = ds_map_find_value(ds_map_find_value(game_stats,"player_1"),list_name)
    
    draw_graph_from_list(x1p1,y3,final_w,final_h,graph);
    
    graph = ds_map_find_value(ds_map_find_value(game_stats,"player_2"),list_name)
    
    draw_graph_from_list(x1p2,y3,final_w,final_h,graph);
    
    var list_name = "planets" 
        
    draw_text(x1p1,y4-text_h,list_name);
    draw_text(x1p2,y4-text_h,list_name);
           
    graph = ds_map_find_value(ds_map_find_value(game_stats,"player_1"),list_name)
    
    draw_graph_from_list(x1p1,y4,final_w,final_h,graph);
    
    graph = ds_map_find_value(ds_map_find_value(game_stats,"player_2"),list_name)
    
    draw_graph_from_list(x1p2,y4,final_w,final_h,graph);
    
    var x1p1 = final_x_title;
    var x1p2 = (1920 - final_x_title);
    var y1 = 24;
        
    draw_set_halign(fa_center);
    draw_set_font(DD_42);
    
    if global.winner = 1
    {
        text1 = "WINNER"
        text2 = "LOSER"
    }
    else
    {
        text1 = "LOSER"
        text2 = "WINNER"
    }
    
    draw_text_colour(x1p1,y1,text1,c_blue,c_blue,c_blue,c_blue,1);
    draw_text_colour(x1p2,y1,text2,c_red,c_red,c_red,c_red,1);
    
    draw_set_font(consolas);
    
    var x1p1 = final_x1_stats ;
    var x1p2 = final_x2_stats ;
    var y1 = final_y_stats ;
   
    draw_ds_map(x1p1,y1,ds_map_find_value(game_stats,"player_1"));
    draw_ds_map(x1p2,y1,ds_map_find_value(game_stats,"player_2"));
        
}